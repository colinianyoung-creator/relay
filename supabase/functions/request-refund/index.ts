// Buyer's first step toward getting money back on a paid order — the seller
// has to approve it (see respond-refund-request) before anything actually
// moves, since these are Connect destination charges and an unconditional
// buyer-triggered refund risks pushing an already-paid-out seller's balance
// negative.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { notifyUser } from '../_shared/notify.ts';
import { formatMoney, SITE_URL } from '../_shared/email.ts';

// A buyer can request a refund any time their payment is still held, and for
// this many days after it's released to the seller. Must match
// src/lib/refundWindow.ts, which hides the button once it's closed.
const REFUND_WINDOW_DAYS = 30;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { orderId, reason, details } = await req.json();
    if (!orderId || !reason) {
      return new Response(JSON.stringify({ error: 'Missing orderId or reason' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, buyer_id, seller_id, status, listing_id, bundle_listing_ids, amount, currency, transfer_status, transfer_released_at')
      .eq('id', orderId)
      .single();
    if (orderError || !order) {
      return new Response(JSON.stringify({ error: 'Order not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (order.buyer_id !== user.id) {
      return new Response(JSON.stringify({ error: "This isn't your order" }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (order.status !== 'paid') {
      return new Response(JSON.stringify({ error: 'This order has not been paid yet' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.transfer_status === 'released' && order.transfer_released_at) {
      const windowEnd = new Date(order.transfer_released_at);
      windowEnd.setDate(windowEnd.getDate() + REFUND_WINDOW_DAYS);
      if (windowEnd.getTime() < Date.now()) {
        const closedOn = windowEnd.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        return new Response(
          JSON.stringify({
            error: `The ${REFUND_WINDOW_DAYS}-day refund window closed on ${closedOn}. Please message the seller directly.`,
          }),
          { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    const { data: refundRequest, error: insertError } = await supabase
      .from('refund_requests')
      .insert({
        order_id: orderId,
        buyer_id: order.buyer_id,
        seller_id: order.seller_id,
        reason,
        details: details || null,
      })
      .select('id')
      .single();
    if (insertError) {
      if (insertError.code === '23505') {
        return new Response(JSON.stringify({ error: 'A refund has already been requested for this order.' }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      console.error(insertError);
      return new Response(JSON.stringify({ error: 'Could not submit that refund request.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const anchorListingId = order.listing_id ?? order.bundle_listing_ids?.[0];
    if (anchorListingId) {
      const { error: messageError } = await supabase.from('messages').insert({
        listing_id: anchorListingId,
        sender_id: user.id,
        recipient_id: order.seller_id,
        body: `I'd like to request a refund for this order — ${reason}.${details ? ` ${details}` : ''} You can approve or decline this from your Orders tab.`,
      });
      if (messageError) console.error('Failed to send refund-request message', messageError);
    }

    // Sent whether or not the in-app message above succeeded — the seller
    // must not miss this. Says what, how much, and links straight to it.
    let itemTitle = 'your order';
    if (anchorListingId) {
      const { data: listing } = await supabase.from('listings').select('title').eq('id', anchorListingId).single();
      if (listing?.title) itemTitle = `"${listing.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`;
    }
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const amountText = formatMoney(Number(order.amount), order.currency);
    await notifyUser(
      supabase,
      order.seller_id,
      `Action needed: refund requested for ${itemTitle} (${amountText})`,
      `<p><strong>A buyer has asked for a refund of ${amountText}</strong> on ${itemTitle}.</p>
       <p>Reason: ${esc(String(reason))}${details ? ` — ${esc(String(details))}` : ''}</p>
       <p>Nothing is refunded until you approve it. Please approve or decline it within 5 days — after that the buyer can ask Relay to decide.</p>
       <p><a href="${SITE_URL}/account?tab=orders" style="display:inline-block;padding:10px 18px;background:#e8583d;color:#fff;border-radius:999px;text-decoration:none;font-weight:600">Review the refund request</a></p>`,
    );

    return new Response(JSON.stringify({ id: refundRequest.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: 'Something went wrong requesting a refund.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

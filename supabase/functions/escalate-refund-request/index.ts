// Buyer-only: asks Relay to review a refund request — one the seller
// declined, or one the seller has left unanswered (see canEscalatePending).
// The payment stays held while it's escalated (see _shared/refundHold.ts).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { notifyUser } from '../_shared/notify.ts';
import { canEscalatePending, SELLER_REPLY_DAYS } from '../_shared/refundHold.ts';
import { escapeHtml } from '../_shared/email.ts';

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

    const { requestId } = await req.json();
    if (!requestId) {
      return new Response(JSON.stringify({ error: 'Missing requestId' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: request, error: requestError } = await supabase
      .from('refund_requests')
      .select('id, order_id, buyer_id, seller_id, status, reason, created_at')
      .eq('id', requestId)
      .single();
    if (requestError || !request) {
      return new Response(JSON.stringify({ error: 'Refund request not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (request.buyer_id !== user.id) {
      return new Response(JSON.stringify({ error: "This isn't your refund request" }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const unanswered = request.status === 'pending';
    if (unanswered) {
      const { data: ret, error: retError } = await supabase
        .from('order_returns')
        .select('shipped_at, received_at')
        .eq('order_id', request.order_id)
        .maybeSingle();
      if (retError || !canEscalatePending(request.created_at, ret)) {
        return new Response(
          JSON.stringify({ error: `The seller has ${SELLER_REPLY_DAYS} days to respond before you can escalate.` }),
          { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    } else if (request.status !== 'declined') {
      return new Response(JSON.stringify({ error: 'This refund request cannot be escalated' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Matching on the status we read stops this overwriting a seller's
    // approval or decline that landed in the meantime.
    const { data: updated, error: updateError } = await supabase
      .from('refund_requests')
      .update({ status: 'escalated', escalated_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', request.status)
      .select('id');
    if (!updateError && !updated?.length) {
      return new Response(JSON.stringify({ error: 'This request has just changed. Refresh and check it again.' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (updateError) {
      console.error(updateError);
      return new Response(JSON.stringify({ error: 'Could not escalate that request.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: admins } = await supabase.from('profiles').select('id').eq('is_admin', true);
    for (const admin of admins ?? []) {
      await notifyUser(
        supabase,
        admin.id,
        'Refund request escalated',
        `<p>A buyer has escalated ${unanswered ? 'an unanswered' : 'a declined'} refund request — ${escapeHtml(String(request.reason))}. Check Admin &gt; Orders to review it.</p>`,
      );
    }

    await notifyUser(
      supabase,
      request.seller_id,
      'A refund request was escalated to Relay',
      `<p>The buyer has asked Relay to review a refund request ${unanswered ? "that hasn't had a response" : 'you declined'} on one of your orders. The payment is on hold while Relay's team looks at it.</p>`,
    );

    return new Response(JSON.stringify({ status: 'escalated' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: 'Something went wrong escalating that request.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * Courier comparison sites shown on an order. Plain links today, so Relay
 * earns nothing from them. To earn a share, paste the tracked link into `url`
 * and set `affiliate: true`; the card then labels it and the link is marked
 * sponsored.
 */
export interface CourierLink {
  id: string;
  label: string;
  url: string;
  affiliate: boolean;
}

export const COURIER_LINKS: CourierLink[] = [
  { id: 'uship', label: 'Get competing van quotes on uShip UK', url: 'https://www.uship.com/uk/', affiliate: false },
  { id: 'smarttaurus', label: 'Get competing quotes on Smart Taurus', url: 'https://www.smarttaurus.com/', affiliate: false },
  {
    id: 'porta',
    label: 'Book a dedicated wheelchair courier (Porta Delivery)',
    url: 'https://portadelivery.co.uk/large-item-courier-service/wheelchairs/',
    affiliate: false,
  },
];

export const hasAffiliateCourierLink = () => COURIER_LINKS.some((l) => l.affiliate);

import { redirect } from 'next/navigation';

export default function MerchantWebhooksRedirectPage() {
  redirect('/merchant/dashboard');
}

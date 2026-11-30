import { redirect } from 'next/navigation';
import { docsRoute } from '@/lib/shared';

/** docs.blockcn.dev is documentation only; the marketing site lives on blockcn.com. */
export default function HomePage() {
  redirect(docsRoute);
}

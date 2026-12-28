import type { Metadata } from 'next';
import { VideosPage } from '@/components/videos/VideosPage';
import { PROJECT_NAME } from '@/lib/project';
import { VIDEOS_OUT } from '@/lib/video-programs/out';

export const metadata: Metadata = {
  title: `Videos – ${PROJECT_NAME}`,
  description:
    'The block programs of MatPilot’s video series “How It Works, Then Build It”: open one in the Blocks page, build it with LEGO® SPIKE Prime, and change it.',
  // Nothing to find here until the first episode is out (ADR 0044 D6).
  ...(VIDEOS_OUT ? {} : { robots: { index: false } }),
};

/** The programs of MatPilot's videos (ADR 0044). */
export default function VideosRoute() {
  return <VideosPage />;
}

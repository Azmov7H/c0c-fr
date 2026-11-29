import { redirect } from 'next/navigation';

// The standalone Thumbnail Studio only faked a render and showed
// /placeholder.png (a 404) while implying a thumbnail had been made.
// Thumbnails are generated per project (project > Media tab), so send the
// legacy URL to /projects, the same way the legacy /media URL used to.
export default function ThumbnailsPage() {
    redirect('/projects');
}

import { ProfileForm } from '@/components/DashboardProfile';
import { ProjectsManager } from '@/components/ProjectsManager';

export const metadata = { title: 'Profile and projects · Agent Usage' };
export default function Page() {
  return (
    <>
      <h1 className="title">Profile and projects</h1>
      <ProfileForm />
      <ProjectsManager />
    </>
  );
}

import Stack from '@mui/material/Stack';
import { CertificationsEditor } from '~/entrypoints/dashboard/sections/profile/CertificationsEditor';
import { EducationEditor } from '~/entrypoints/dashboard/sections/profile/EducationEditor';
import { ExperienceEditor } from '~/entrypoints/dashboard/sections/profile/ExperienceEditor';
import { ImportCvCard } from '~/entrypoints/dashboard/sections/profile/ImportCvCard';
import { ProfileDetailsCard } from '~/entrypoints/dashboard/sections/profile/ProfileDetailsCard';
import { ProjectsEditor } from '~/entrypoints/dashboard/sections/profile/ProjectsEditor';
import type { Profile } from '~/lib/types';

export function ProfileSection({
  draft,
  completeness,
  importing,
  analyzingLinks,
  hasKey,
  onChange,
  onImportPdf,
  onImportLinks,
}: {
  draft: Profile;
  completeness: { pct: number; missing: string[] };
  importing: boolean;
  analyzingLinks: boolean;
  hasKey: boolean;
  onChange: (next: Profile) => void;
  onImportPdf: (file: File) => void;
  onImportLinks: (links: string) => void;
}) {
  const patch = (values: Partial<Profile>) => onChange({ ...draft, ...values });
  const isEmpty = !draft.fullName && draft.experience.length === 0;

  return (
    <Stack spacing={3}>
      <ImportCvCard
        importing={importing}
        analyzingLinks={analyzingLinks}
        hasKey={hasKey}
        isEmpty={isEmpty}
        onImportPdf={onImportPdf}
        onImportLinks={onImportLinks}
      />

      <ProfileDetailsCard
        draft={draft}
        completeness={completeness}
        onChange={onChange}
      />

      <ExperienceEditor
        items={draft.experience}
        onChange={(experience) => patch({ experience })}
      />

      <EducationEditor
        items={draft.education}
        onChange={(education) => patch({ education })}
      />

      <ProjectsEditor
        items={draft.projects}
        onChange={(projects) => patch({ projects })}
      />

      <CertificationsEditor
        certifications={draft.certifications}
        languages={draft.languages}
        onCertificationsChange={(certifications) => patch({ certifications })}
        onLanguagesChange={(languages) => patch({ languages })}
      />
    </Stack>
  );
}

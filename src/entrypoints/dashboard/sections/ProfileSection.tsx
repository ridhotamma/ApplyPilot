import Typography from '@mui/material/Typography';
import type { Profile } from '~/lib/types';
import { Button } from '~/ui/components';
import { CertificationsEditor } from '~/entrypoints/dashboard/sections/profile/CertificationsEditor';
import { EducationEditor } from '~/entrypoints/dashboard/sections/profile/EducationEditor';
import { ExperienceEditor } from '~/entrypoints/dashboard/sections/profile/ExperienceEditor';
import { ImportCvCard } from '~/entrypoints/dashboard/sections/profile/ImportCvCard';
import { ProfileDetailsCard } from '~/entrypoints/dashboard/sections/profile/ProfileDetailsCard';
import { ProjectsEditor } from '~/entrypoints/dashboard/sections/profile/ProjectsEditor';

export function ProfileSection({
  draft,
  completeness,
  saving,
  importing,
  dirty,
  onChange,
  onSave,
  onImportPdf,
  onLoadSample,
}: {
  draft: Profile;
  completeness: { pct: number; missing: string[] };
  saving: boolean;
  importing: boolean;
  dirty: boolean;
  onChange: (next: Profile) => void;
  onSave: () => void;
  onImportPdf: (file: File) => void;
  onLoadSample: () => void;
}) {
  const patch = (values: Partial<Profile>) => onChange({ ...draft, ...values });
  const isEmpty = !draft.fullName && draft.experience.length === 0;

  return (
    <div className="stack">
      <ImportCvCard
        importing={importing}
        isEmpty={isEmpty}
        onImportPdf={onImportPdf}
        onLoadSample={onLoadSample}
      />

      <ProfileDetailsCard
        draft={draft}
        completeness={completeness}
        saving={saving}
        importing={importing}
        dirty={dirty}
        onChange={onChange}
        onSave={onSave}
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

      <div className="row">
        <Button variant="primary" onClick={onSave} disabled={saving || importing}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Typography variant="caption" color="text.secondary">
          {dirty ? 'Unsaved changes' : 'All changes saved locally'}
        </Typography>
      </div>
    </div>
  );
}

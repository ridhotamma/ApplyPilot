import Typography from '@mui/material/Typography';
import type { Profile } from '~/lib/types';
import { Button, Card, Field, Input, Textarea } from '~/ui/components';
import { commaToList } from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type LinkKey = keyof Profile['links'];

export function ProfileDetailsCard({
  draft,
  completeness,
  saving,
  importing,
  dirty,
  onChange,
  onSave,
}: {
  draft: Profile;
  completeness: { pct: number; missing: string[] };
  saving: boolean;
  importing: boolean;
  dirty: boolean;
  onChange: (next: Profile) => void;
  onSave: () => void;
}) {
  const patch = (values: Partial<Profile>) => onChange({ ...draft, ...values });
  const patchLink = (key: LinkKey, value: string) =>
    patch({ links: { ...draft.links, [key]: value } });

  return (
    <Card
      title="Profile details"
      subtitle="Only facts from this page can appear in a tailored document."
      actions={
        <Button
          size="sm"
          variant="primary"
          onClick={onSave}
          disabled={saving || importing}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      }
    >
      <div className="stack">
        <div>
          <div className="row-between">
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: 'text.secondary' }}
            >
              Profile completeness
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              {completeness.pct}%
            </Typography>
          </div>
          <div className="progress">
            <div
              className="progress-fill"
              style={{ width: `${completeness.pct}%` }}
            />
          </div>
          {completeness.missing.length > 0 && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 1 }}
            >
              Missing: {completeness.missing.join(' · ')}
            </Typography>
          )}
        </div>

        <div className="grid-2">
          <Field label="Full name">
            <Input
              value={draft.fullName}
              onChange={(event) => patch({ fullName: event.target.value })}
              placeholder="Ridho Pratama"
            />
          </Field>
          <Field label="Headline">
            <Input
              value={draft.headline}
              onChange={(event) => patch({ headline: event.target.value })}
              placeholder="Senior Backend Engineer"
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={draft.email}
              onChange={(event) => patch({ email: event.target.value })}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Phone">
            <Input
              value={draft.phone}
              onChange={(event) => patch({ phone: event.target.value })}
              placeholder="+62 812 …"
            />
          </Field>
          <Field label="Location">
            <Input
              value={draft.location}
              onChange={(event) => patch({ location: event.target.value })}
              placeholder="Jakarta, Indonesia"
            />
          </Field>
          <Field label="LinkedIn">
            <Input
              value={draft.links.linkedin ?? ''}
              onChange={(event) => patchLink('linkedin', event.target.value)}
              placeholder="https://linkedin.com/in/…"
            />
          </Field>
          <Field label="GitHub">
            <Input
              value={draft.links.github ?? ''}
              onChange={(event) => patchLink('github', event.target.value)}
              placeholder="https://github.com/…"
            />
          </Field>
          <Field label="Portfolio">
            <Input
              value={draft.links.portfolio ?? ''}
              onChange={(event) => patchLink('portfolio', event.target.value)}
              placeholder="https://…"
            />
          </Field>
        </div>

        <Field
          label="Professional summary"
          hint="3–5 sentences. Rephrased per job, never invented."
        >
          <Textarea
            rows={5}
            value={draft.summary}
            onChange={(event) => patch({ summary: event.target.value })}
            placeholder="What you build, the scale you work at, and what you are looking for."
          />
        </Field>

        <Field
          label="Skills"
          hint="Comma separated. Never added to a CV unless listed here."
        >
          <Textarea
            rows={3}
            value={draft.skills.join(', ')}
            onChange={(event) =>
              patch({ skills: commaToList(event.target.value) })
            }
            placeholder="Go, TypeScript, PostgreSQL, Kafka, Kubernetes…"
          />
        </Field>

        <div className="row">
          <Button
            variant="primary"
            onClick={onSave}
            disabled={saving || importing}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <Typography variant="caption" color="text.secondary">
            {dirty ? 'Unsaved changes' : 'Saved locally'}
          </Typography>
        </div>
      </div>
    </Card>
  );
}

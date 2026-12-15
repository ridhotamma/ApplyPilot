import { MenuItem } from '@mui/material';
import type { Settings } from '~/lib/types';
import { Badge, Button, Card, Field, Input, Select } from '~/ui/components';

export function DefaultsCard({
  draft,
  saving,
  dirty,
  onDraftChange,
  onSave,
}: {
  draft: Settings;
  saving: boolean;
  dirty: boolean;
  onDraftChange: (next: Settings) => void;
  onSave: () => void;
}) {
  const patchDefaults = (patch: Partial<Settings['defaults']>) =>
    onDraftChange({ ...draft, defaults: { ...draft.defaults, ...patch } });

  return (
    <Card title="Defaults" subtitle="Used to fill common screening fields.">
      <div className="stack">
        <div className="grid-3">
          <Field label="Output language">
            <Select
              value={draft.languageMode}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  languageMode: event.target.value as Settings['languageMode'],
                })
              }
            >
              <MenuItem value="auto">Auto from JD</MenuItem>
              <MenuItem value="en">English</MenuItem>
              <MenuItem value="id">Bahasa Indonesia</MenuItem>
            </Select>
          </Field>
          <Field label="Daily application cap" hint="1–100. Resets at midnight.">
            <Input
              type="number"
              min={1}
              max={100}
              value={draft.dailyCap}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  dailyCap: Number.parseInt(event.target.value, 10) || 1,
                })
              }
            />
          </Field>
          <Field
            label="Must-have keywords"
            hint="Comma separated. Missing keywords lower a job's score."
          >
            <Input
              value={draft.mustHaveKeywords.join(', ')}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  mustHaveKeywords: event.target.value
                    .split(',')
                    .map((item) => item.trim()),
                })
              }
              placeholder="backend, remote"
            />
          </Field>
        </div>

        <div className="grid-2">
          <Field label="Expected salary">
            <Input
              value={draft.defaults.salaryExpectation}
              onChange={(event) =>
                patchDefaults({ salaryExpectation: event.target.value })
              }
              placeholder="Rp 25–30 million/month"
            />
          </Field>
          <Field label="Notice period">
            <Input
              value={draft.defaults.noticePeriod}
              onChange={(event) =>
                patchDefaults({ noticePeriod: event.target.value })
              }
              placeholder="30 days"
            />
          </Field>
          <Field label="Work authorization">
            <Input
              value={draft.defaults.workAuthorization}
              onChange={(event) =>
                patchDefaults({ workAuthorization: event.target.value })
              }
              placeholder="Yes"
            />
          </Field>
          <Field label="Willing to relocate">
            <Input
              value={draft.defaults.willingToRelocate}
              onChange={(event) =>
                patchDefaults({ willingToRelocate: event.target.value })
              }
              placeholder="Yes"
            />
          </Field>
          <Field label="Earliest start">
            <Input
              value={draft.defaults.earliestStart}
              onChange={(event) =>
                patchDefaults({ earliestStart: event.target.value })
              }
              placeholder="Within 30 days"
            />
          </Field>
        </div>

        <div className="row">
          <Button variant="primary" onClick={onSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          {dirty && <Badge tone="warn">unsaved</Badge>}
        </div>
      </div>
    </Card>
  );
}

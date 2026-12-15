import { Button, Card, Field, Input, Textarea } from '~/ui/components';

export interface ManualJobDraft {
  title: string;
  company: string;
  description: string;
}

export function ManualCaptureCard({
  draft,
  onChange,
  onCapture,
  onBack,
}: {
  draft: ManualJobDraft;
  onChange: (next: ManualJobDraft) => void;
  onCapture: () => void;
  onBack: () => void;
}) {
  return (
    <Card
      title="Capture a job"
      subtitle="Paste the description; tailoring needs it."
      actions={
        <Button size="sm" variant="ghost" onClick={onBack}>
          Back
        </Button>
      }
    >
      <div className="stack">
        <Field label="Job title">
          <Input
            value={draft.title}
            onChange={(event) => onChange({ ...draft, title: event.target.value })}
            placeholder="Senior Backend Engineer"
          />
        </Field>
        <Field label="Company">
          <Input
            value={draft.company}
            onChange={(event) => onChange({ ...draft, company: event.target.value })}
            placeholder="Acme Indonesia"
          />
        </Field>
        <Field label="Description">
          <Textarea
            rows={9}
            value={draft.description}
            onChange={(event) =>
              onChange({ ...draft, description: event.target.value })
            }
            placeholder="Paste the full job description…"
          />
        </Field>
        <Button variant="primary" onClick={onCapture}>
          Capture job
        </Button>
      </div>
    </Card>
  );
}

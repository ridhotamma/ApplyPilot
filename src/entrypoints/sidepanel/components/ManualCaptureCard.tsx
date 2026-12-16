import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { validateManualJob } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';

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
  const { visibleErrors, touch, validateAll } = useFormValidation({
    values: draft,
    validate: validateManualJob,
  });

  const handleCapture = () => {
    if (!validateAll()) return;
    onCapture();
  };

  return (
    <Card>
      <CardHeader
        title="Capture a job"
        subheader="Paste the description; tailoring needs it."
        action={
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={onBack}
          >
            Back
          </Button>
        }
      />
      <CardContent>
        <Stack spacing={2.5}>
          <TextField
            label="Job title"
            required
            error={Boolean(visibleErrors.title)}
            helperText={visibleErrors.title}
            value={draft.title}
            onChange={(event) =>
              onChange({ ...draft, title: event.target.value })
            }
            onBlur={() => touch('title')}
            placeholder="Senior Backend Engineer"
          />
          <TextField
            label="Company"
            value={draft.company}
            onChange={(event) =>
              onChange({ ...draft, company: event.target.value })
            }
            placeholder="Acme Indonesia"
          />
          <TextField
            label="Description"
            required
            error={Boolean(visibleErrors.description)}
            helperText={
              visibleErrors.description ??
              'Paste the full job description (at least 80 characters).'
            }
            multiline
            minRows={9}
            value={draft.description}
            onChange={(event) =>
              onChange({ ...draft, description: event.target.value })
            }
            onBlur={() => touch('description')}
            placeholder="Paste the full job description…"
          />
          <Button variant="contained" color="primary" onClick={handleCapture}>
            Capture job
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

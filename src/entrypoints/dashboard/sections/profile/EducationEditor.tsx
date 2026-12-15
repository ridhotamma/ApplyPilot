import type { EducationItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { Button, Card, EmptyState, Field, Input } from '~/ui/components';
import { AddIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import { patchById, removeById } from '~/entrypoints/dashboard/sections/profile/profile-helpers';

export function EducationEditor({
  items,
  onChange,
}: {
  items: EducationItem[];
  onChange: (items: EducationItem[]) => void;
}) {
  const patchItem = (id: string, values: Partial<EducationItem>) =>
    onChange(patchById(items, id, values));

  const addEducation = () =>
    onChange([
      ...items,
      {
        id: uid('edu'),
        school: '',
        degree: '',
        field: '',
        start: '',
        end: '',
        notes: '',
      },
    ]);

  return (
    <Card
      title="Education"
      actions={
        <Button size="sm" startIcon={<AddIcon />} onClick={addEducation}>
          Add education
        </Button>
      }
    >
      <div className="stack">
        {items.map((education) => (
          <ItemCard
            key={education.id}
            title="Education"
            removeLabel="Remove education"
            onRemove={() => onChange(removeById(items, education.id))}
          >
            <div className="grid-2">
              <Field label="School">
                <Input
                  value={education.school}
                  onChange={(event) =>
                    patchItem(education.id, { school: event.target.value })
                  }
                />
              </Field>
              <Field label="Degree">
                <Input
                  value={education.degree}
                  onChange={(event) =>
                    patchItem(education.id, { degree: event.target.value })
                  }
                />
              </Field>
              <Field label="Field">
                <Input
                  value={education.field ?? ''}
                  onChange={(event) =>
                    patchItem(education.id, { field: event.target.value })
                  }
                />
              </Field>
              <Field label="Notes">
                <Input
                  value={education.notes ?? ''}
                  onChange={(event) =>
                    patchItem(education.id, { notes: event.target.value })
                  }
                  placeholder="GPA 3.6/4.0"
                />
              </Field>
              <Field label="Start">
                <Input
                  value={education.start ?? ''}
                  onChange={(event) =>
                    patchItem(education.id, { start: event.target.value })
                  }
                />
              </Field>
              <Field label="End">
                <Input
                  value={education.end ?? ''}
                  onChange={(event) =>
                    patchItem(education.id, { end: event.target.value })
                  }
                />
              </Field>
            </div>
          </ItemCard>
        ))}
        {items.length === 0 && (
          <EmptyState
            compact
            title="No education entries yet"
            body="Add your highest degree or most recent education so tailored documents stay complete."
            illustrationSrc="/illustrations/education.svg"
            illustrationAlt="Graduate with cap and diploma illustration"
          />
        )}
      </div>
    </Card>
  );
}

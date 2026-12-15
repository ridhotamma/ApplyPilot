import type { ExperienceItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { Button, Card, EmptyState, Field, Input, Textarea } from '~/ui/components';
import { AddIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  commaToList,
  linesToList,
  listToLines,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

export function ExperienceEditor({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  const patchItem = (id: string, values: Partial<ExperienceItem>) =>
    onChange(patchById(items, id, values));

  const addRole = () =>
    onChange([
      ...items,
      {
        id: uid('exp'),
        company: '',
        title: '',
        start: '',
        end: 'present',
        location: '',
        bullets: [],
        tech: [],
      },
    ]);

  return (
    <Card
      title="Experience"
      subtitle="The raw material. Tailoring may rephrase, never invent."
      actions={
        <Button size="sm" startIcon={<AddIcon />} onClick={addRole}>
          Add role
        </Button>
      }
    >
      {items.length === 0 && (
        <EmptyState
          compact
          title="No experience yet"
          body="Add your most recent role first. You can paste bullets straight from your current CV."
          illustrationSrc="/illustrations/experience.svg"
          illustrationAlt="Person working at a desk illustration"
        />
      )}
      <div className="stack">
        {items.map((experience, index) => (
          <ItemCard
            key={experience.id}
            title={`Role ${index + 1}`}
            removeLabel="Remove role"
            onRemove={() => onChange(removeById(items, experience.id))}
          >
            <div className="grid-2">
              <Field label="Company">
                <Input
                  value={experience.company}
                  onChange={(event) =>
                    patchItem(experience.id, { company: event.target.value })
                  }
                />
              </Field>
              <Field label="Job title">
                <Input
                  value={experience.title}
                  onChange={(event) =>
                    patchItem(experience.id, { title: event.target.value })
                  }
                />
              </Field>
              <Field label="Start (YYYY-MM)">
                <Input
                  value={experience.start}
                  onChange={(event) =>
                    patchItem(experience.id, { start: event.target.value })
                  }
                  placeholder="2022-03"
                />
              </Field>
              <Field label="End (YYYY-MM or present)">
                <Input
                  value={experience.end}
                  onChange={(event) =>
                    patchItem(experience.id, { end: event.target.value })
                  }
                  placeholder="present"
                />
              </Field>
            </div>
            <Field label="Location">
              <Input
                value={experience.location ?? ''}
                onChange={(event) =>
                  patchItem(experience.id, { location: event.target.value })
                }
                placeholder="Jakarta, Indonesia"
              />
            </Field>
            <Field label="Bullets (one per line)">
              <Textarea
                rows={5}
                value={listToLines(experience.bullets)}
                onChange={(event) =>
                  patchItem(experience.id, {
                    bullets: linesToList(event.target.value),
                  })
                }
                placeholder={
                  'Led the redesign of checkout, reducing p95 latency by 38%.\nDesigned an idempotency layer that eliminated duplicate captures.'
                }
              />
            </Field>
            <Field label="Tech (comma separated)">
              <Input
                value={experience.tech.join(', ')}
                onChange={(event) =>
                  patchItem(experience.id, {
                    tech: commaToList(event.target.value),
                  })
                }
              />
            </Field>
          </ItemCard>
        ))}
      </div>
    </Card>
  );
}

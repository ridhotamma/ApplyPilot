import Typography from '@mui/material/Typography';
import { Card } from '~/ui/components';

export function AboutCard() {
  return (
    <Card title="About">
      <div className="small muted" style={{ display: 'grid', gap: 8 }}>
        <div>
          <Typography component="span" sx={{ fontWeight: 700 }}>
            ApplyPilot 0.2.0
          </Typography>{' '}
          · Manifest V3 · local-first
        </div>
        <div>
          Extracts job details from the current page, then generates a tailored
          CV/resume and cover letter from your profile facts. Download or copy
          them and upload them on the application page yourself.
        </div>
        <div>
          Five model presets plus custom endpoints, storage, tabs, and a side
          panel. Custom endpoints need an explicit grant.
        </div>
        <div>
          No auto-fill, no auto-submit, no form uploads. You stay in control of
          every application.
        </div>
        <div>
          Illustrations, app icon, and favicons are original ApplyPilot assets.
          State illustrations share a consistent light-blue/black outline style.
        </div>
      </div>
    </Card>
  );
}

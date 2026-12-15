import Typography from '@mui/material/Typography';
import { Card } from '~/ui/components';

export function AboutCard() {
  return (
    <Card title="About">
      <div className="small muted" style={{ display: 'grid', gap: 6 }}>
        <div>
          <Typography component="span" sx={{ fontWeight: 700 }}>
            ApplyPilot 0.1.0
          </Typography>{' '}
          · Manifest V3 · local-first
        </div>
        <div>
          Five job boards, four model presets plus custom endpoints, storage, tabs,
          and a side panel. Custom endpoints need an explicit grant.
        </div>
        <div>
          Never submits, never solves CAPTCHAs, never bypasses rate limits. You are
          responsible for your accounts and the accuracy of every application.
        </div>
        <div>
          Illustrations from Pixabay (Mohamed_hassan). App icon and favicons are
          original ApplyPilot assets.
        </div>
      </div>
    </Card>
  );
}

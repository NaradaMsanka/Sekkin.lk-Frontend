import { Box } from '@mui/material';
import Reveal from './Reveal';
import AnimatedLogo from './AnimatedLogo/AnimatedLogo';

export default function BrandShowcase() {
  return (
    <Reveal className="brand-showcase" delay={120} aria-label="SEKKIN.LK beauty collection" sx={{
      width: '100%', maxWidth: 360, justifySelf: 'center',
      height: { xs: 280, sm: 320 }, borderRadius: '180px 180px 24px 24px',
      position: 'relative', overflow: 'hidden', display: 'grid', placeItems: 'center', border: '1px solid #E8D7CC',
      perspective: '900px',
      background: 'radial-gradient(ellipse at 45% 30%, #FAF1E8 0%, #EFE2DB 68%)',
    }}>
      <Box className="brand-showcase__ring" aria-hidden="true" sx={{ position: 'absolute', width: '80%', aspectRatio: '1', border: '1px solid #C4A58C', borderRadius: '50%', opacity: 0.45, transform: 'translate(36%, -15%)' }} />
      <Box className="brand-showcase__ring brand-showcase__ring--outer" aria-hidden="true" sx={{ position: 'absolute', width: '95%', aspectRatio: '1', border: '1px solid #C4A58C', borderRadius: '50%', opacity: 0.4, transform: 'translate(38%, -12%)' }} />
      <Box className="brand-showcase__float" sx={{ width: { xs: 180, sm: 205 }, position: 'relative' }}>
        <AnimatedLogo />
      </Box>
    </Reveal>
  );
}

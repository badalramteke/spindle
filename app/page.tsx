import { HealthCheckCard } from '@/components/health/HealthCheckCard';
import { CatalogPreview } from '@/components/landing/CatalogPreview';
import { ClusterHero } from '@/components/landing/ClusterHero';
import { PhaseReadinessCard } from '@/components/landing/PhaseReadinessCard';
import { PorterMatcherCard } from '@/components/landing/PorterMatcherCard';
import { ZonesGrid } from '@/components/landing/ZonesGrid';
import { AppShell } from '@/components/layout/AppShell';

export default function HomePage() {
  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <ClusterHero />
        <ZonesGrid />
        <CatalogPreview />
        <section
          id="porter-tiers"
          aria-labelledby="porter-tiers-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          <PorterMatcherCard />
          <PhaseReadinessCard />
        </section>
      </div>
      <HealthCheckCard />
    </AppShell>
  );
}

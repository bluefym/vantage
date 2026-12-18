import { useState } from 'react';
import { Button, PageHeader, Tabs } from '@/components/app/kit';
import { BuildSkillsCard } from './BuildSkillsCard';
import { LearningCard } from './LearningCard';

export default function CoursesPage() {
  const [tab, setTab] = useState('recommended');
  return (
    <>
      <PageHeader title="Courses" description="Free and paid courses and certifications for the skills you are building." />
      <Tabs
        label="Courses"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'recommended', label: 'Recommended' },
          { value: 'learning', label: 'My learning' },
        ]}
      />
      {tab === 'recommended' ? (
        <BuildSkillsCard />
      ) : (
        <LearningCard
          browse={
            <Button size="sm" variant="secondary" onClick={() => setTab('recommended')}>
              Browse courses
            </Button>
          }
        />
      )}
    </>
  );
}

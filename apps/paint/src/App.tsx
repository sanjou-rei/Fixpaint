import React, { useState } from 'react';
import { INITIAL_PROJECTS } from './data/canvasPresets';
import { GalleryPage } from './pages/GalleryPage';
import { PaintStudioPage } from './pages/PaintStudioPage';
import type { PaintProjectMeta } from './types/paintTypes';

export function App(): React.ReactElement {
  const [projects, setProjects] = useState<PaintProjectMeta[]>(INITIAL_PROJECTS);
  const [activeProject, setActiveProject] = useState<PaintProjectMeta | null>(null);

  const handleCreateProject = (meta: {
    title: string;
    width: number;
    height: number;
    dpi: number;
  }) => {
    const created: PaintProjectMeta = {
      id: `proj-${Date.now()}`,
      title: meta.title,
      width: meta.width,
      height: meta.height,
      dpi: meta.dpi,
      updatedAt: Date.now(),
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProject(created);
  };

  if (activeProject) {
    return (
      <PaintStudioPage
        project={activeProject}
        onBackToGallery={() => setActiveProject(null)}
      />
    );
  }

  return (
    <GalleryPage
      projects={projects}
      onOpenProject={(proj) => setActiveProject(proj)}
      onCreateProject={handleCreateProject}
    />
  );
}

export default App;

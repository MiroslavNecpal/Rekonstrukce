import { TopBar } from './ui/TopBar';
import { Scene3D } from './scene/Scene3D';
import { Plan2D } from './plan2d/Plan2D';
import { useApp } from './store/useApp';
import { demoBuilding } from '../data/building/demo';

export default function App() {
  const viewMode = useApp((s) => s.viewMode);
  const building = demoBuilding;

  return (
    <div className="app">
      <TopBar />
      <main className="stage">
        {viewMode === '3d' ? <Scene3D building={building} /> : <Plan2D building={building} />}
        <div className="stage__hint">
          {viewMode === '3d'
            ? 'Ťahaj na otočenie · koliesko alebo dva prsty na zoom · pravé tlačidlo na posun'
            : 'Pôdorys je generovaný z rovnakých dát ako 3D'}
        </div>
      </main>
    </div>
  );
}

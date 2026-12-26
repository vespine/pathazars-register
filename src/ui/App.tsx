import { AboutScreen } from './AboutScreen';
import { RollScreen } from './RollScreen';
import { SheetRoute } from './SheetRoute';
import { useRoute } from './useRoute';

export function App() {
  const route = useRoute();
  return (
    <main>
      <header class="banner">
        <h1>Pathazar's Register of Adventurers</h1>
        <p>
          <em>Kept by Pathazar the Unpostponed, Frog of the Post</em>
        </p>
        <p>
          <em>Sign clearly. Mind the damp.</em>
        </p>
      </header>
      {route.screen === 'roll' && <RollScreen />}
      {route.screen === 'about' && <AboutScreen />}
      {route.screen === 'sheet' && <SheetRoute key={route.id} id={route.id} />}
    </main>
  );
}

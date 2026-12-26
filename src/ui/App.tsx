import { AboutScreen } from './AboutScreen';
import { NotSaved } from './Alerts';
import { HomebrewNotice, LibraryProvider } from './LibraryContext';
import { RollScreen } from './RollScreen';
import { SheetRoute } from './SheetRoute';
import { useAnyFailed } from './unsaved';
import { UpdatePrompt } from './UpdatePrompt';
import { useRoute } from './useRoute';

export function App() {
  const route = useRoute();
  // Whichever screen he is on, while any change is only in memory.
  const warning = useAnyFailed() && <NotSaved />;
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
      <UpdatePrompt />
      {/* The sheet puts it beside its backup button. */}
      {route.screen !== 'sheet' && warning}
      {route.screen !== 'about' && <HomebrewNotice />}
      <LibraryProvider>
        {route.screen === 'roll' && <RollScreen />}
        {route.screen === 'about' && <AboutScreen />}
        {route.screen === 'sheet' && <SheetRoute key={route.id} id={route.id} warning={warning} />}
      </LibraryProvider>
    </main>
  );
}

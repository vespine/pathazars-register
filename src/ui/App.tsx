import { useEffect } from 'preact/hooks';
import { AboutScreen } from './AboutScreen';
import { NotSaved } from './Alerts';
import { readHints } from './hintsSetting';
import { GuideRoute } from './homebrew/guide/GuideRoute';
import { HomebrewRoute } from './homebrew/HomebrewRoute';
import { HomebrewScreen } from './homebrew/HomebrewScreen';
import { HomebrewNotice, LibraryProvider } from './LibraryContext';
import { CatalogueScreen } from './monsters/CatalogueScreen';
import { MonsterGuideRoute } from './monsters/guide/MonsterGuideRoute';
import { MonsterFormRoute } from './monsters/MonsterFormRoute';
import { MonsterRoute } from './monsters/MonsterRoute';
import { RollScreen } from './RollScreen';
import { SheetRoute } from './SheetRoute';
import { useAnyFailed } from './unsaved';
import { UpdatePrompt } from './UpdatePrompt';
import { useRoute } from './useRoute';

export function App() {
  const route = useRoute();
  useEffect(readHints, []);
  // Whichever screen he is on, while any change is only in memory.
  const warning = useAnyFailed() && <NotSaved />;
  const title = "Pathazar's Register of Adventurers";
  if (route.screen === 'roll') {
    return (
      <main class="home">
        {/* The booth takes the place of the header. */}
        <h1 class="visually-hidden">{title}</h1>
        <LibraryProvider>
          <RollScreen
            notices={
              <>
                <UpdatePrompt />
                {warning}
                <HomebrewNotice />
              </>
            }
          />
        </LibraryProvider>
      </main>
    );
  }
  if (route.screen === 'monsters') {
    return (
      <main class="home catalogue">
        <h1 class="visually-hidden">{title}</h1>
        <CatalogueScreen
          notices={
            <>
              <UpdatePrompt />
              {warning}
            </>
          }
        />
      </main>
    );
  }
  if (route.screen === 'monster' || route.screen === 'changeMonster' || route.screen === 'monsterForm') {
    return (
      <main class="home catalogue">
        <h1 class="visually-hidden">{title}</h1>
        <UpdatePrompt />
        {route.screen === 'monster' && <MonsterRoute key={route.id} id={route.id} warning={warning} />}
        {route.screen === 'changeMonster' && <MonsterGuideRoute key={route.id} id={route.id} step={route.step} warning={warning} />}
        {route.screen === 'monsterForm' && <MonsterFormRoute key={route.id} id={route.id} warning={warning} />}
      </main>
    );
  }
  return (
    <main>
      <header class="banner">
        <h1>{title}</h1>
        <p>
          <em>Kept by Pathazar the Unpostponed, Frog of the Post</em>
        </p>
        <p>
          <em>Sign clearly. Mind the damp.</em>
        </p>
      </header>
      <UpdatePrompt />
      {/* A sheet or a form puts it beside its backup button. */}
      {!('id' in route) && warning}
      {/* A form that can't be opened says so itself. */}
      {route.screen !== 'about' && route.screen !== 'edit' && route.screen !== 'guide' && <HomebrewNotice />}
      <LibraryProvider>
        {route.screen === 'about' && <AboutScreen />}
        {route.screen === 'sheet' && <SheetRoute key={route.id} id={route.id} warning={warning} />}
        {route.screen === 'homebrew' && <HomebrewScreen />}
        {route.screen === 'edit' && <HomebrewRoute key={route.id} id={route.id} warning={warning} />}
        {route.screen === 'guide' && <GuideRoute key={route.id} id={route.id} step={route.step} warning={warning} />}
      </LibraryProvider>
    </main>
  );
}

import { render } from 'preact';
import './styles/app.css';
import './styles/home.css';
import './styles/catalogue.css';
import './styles/print.css';
import { App } from './ui/App';
import { startUpdates } from './ui/updates';

render(<App />, document.getElementById('app')!);
void startUpdates();

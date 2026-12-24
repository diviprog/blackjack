import { DEFAULT_SETTINGS } from '../storage';
import TableScreen from './TableScreen';
import './app.css';

export default function App() {
  return <TableScreen settings={DEFAULT_SETTINGS} onFinish={() => {}} />;
}

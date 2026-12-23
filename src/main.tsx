import 'primeicons/primeicons.css';
import './index.css';
import { jeMobil, ukazIbaPocitac } from './zariadenie';

const root = document.getElementById('root')!;
if (jeMobil()) ukazIbaPocitac(root);
else void import('./spusti').then((m) => m.spusti(root));

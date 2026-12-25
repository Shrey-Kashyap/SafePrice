import { BootstrapSnapshot } from './api.models';
declare global { interface Window { __SAFEPRICE_BOOTSTRAP__?: BootstrapSnapshot; } }
export {};

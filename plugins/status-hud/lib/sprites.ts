// The pane's sprite choice (`paneIcon`): the upstream helmet is drawn by layout.ts; this file adds the koi.
import type { Config } from './config'
import { C, type Col } from './cells'

const KOI = [
  '................', '......KKK.......', '....KKRRRKK...KK', '..KKWWRRWWWK.KWK',
  '.KWWRRWWWRRWKWWK', 'KWEWRRWWWRRRWWK.', 'KWWWWWWWWWWWWWK.', '.KWWWWRRWWWWKWWK',
  '..KKWWRRWWKK.KWK', '....KKOKKK....KK', '.....KOK........', '................',
]
const KOI_PX: Record<string, Col> = { K: C.ol, W: C.white, R: '#e85430', O: C.orange, E: C.bg }

/** The pane's sprite: the koi when `paneIcon: koi`, else the given default (the helmet). */
export const paneSprite = (cfg: Config, helm: string[], px: Record<string, Col>): [string[], Record<string, Col>] =>
  cfg.paneIcon === 'koi' ? [KOI, KOI_PX] : [helm, px]

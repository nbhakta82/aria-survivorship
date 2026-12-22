import { defineStore } from 'pinia'
import { emptyHistory } from './engine/history.js'

/** Held in memory only. On a shared clinic computer nothing is left behind; the plan lives in its link. */
export const useHistoryStore = defineStore('survivorshipHistory', {
  state: () => ({ history: emptyHistory(), ask: { radiation: [], surgery: false, addOns: [] } }),
  actions: {
    reset(stratum = 'D') { this.history = { ...emptyHistory(), stratum }; this.ask = { radiation: [], surgery: false, addOns: [] } },
    set(history, ask = { radiation: [], surgery: false, addOns: [] }) { this.history = history; this.ask = ask }
  }
})

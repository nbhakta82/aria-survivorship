import { defineStore } from 'pinia'
import { emptyHistory } from './engine/history.js'

/** Held in memory only. On a shared clinic computer nothing is left behind; the plan lives in its link. */
export const useHistoryStore = defineStore('survivorshipHistory', {
  persist: false, // ARIA has a plugin that can keep stores in the browser; this one holds patient history
  state: () => ({ history: emptyHistory(), ask: { radiation: [], surgery: false, addOns: [] }, stratumChanged: false, carried: false, waiting: [] }),
  actions: {
    reset(stratum) { this.history = { ...emptyHistory(), stratum }; this.carried = false; this.waiting = []; this.stratumChanged = false; this.ask = { radiation: [], surgery: false, addOns: [] } },
    set(history, ask = { radiation: [], surgery: false, addOns: [] }) { this.history = history; this.ask = ask }
  }
})

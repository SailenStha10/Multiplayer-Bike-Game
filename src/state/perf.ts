// How far the picture has been turned down to keep the ride smooth on this device.
import { create } from 'zustand'

export const usePerf = create(() => ({ scale: 1, lite: false }))

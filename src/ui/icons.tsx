/** One small icon set, drawn at the same weight. */
import type { ReactNode } from 'react'
const I = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
export const PointIcon = () => <I><path d="M10 13V4.500a1.800 1.800 0 0 1 3.600 0V11h2.900a3 3 0 0 1 3 3v2.500a5 5 0 0 1 -5 5h-2.700a5 5 0 0 1 -4 -2L5 15.500a1.700 1.700 0 0 1 2.600 -2.100L10 15.500" /></I>
export const SayIcon = () => <I><path d="M4 10v4h3.500l5 4V6l-5 4z" /><path d="M16.500 9.500a4 4 0 0 1 0 5M19 7a8 8 0 0 1 0 10" /></I>
export const SeeIcon = () => <I><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></I>
export const BackIcon = () => <I><path d="M15 5l-7 7 7 7" /></I>
export const SoundIcon = ({ off }: { off: boolean }) => <I><path d="M4 10v4h3.500l5 4V6l-5 4z" />{off ? <path d="M17 9.500l5 5M22 9.500l-5 5" /> : <path d="M16.500 9.500a4 4 0 0 1 0 5M19 7a8 8 0 0 1 0 10" />}</I>

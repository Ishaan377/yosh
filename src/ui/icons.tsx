/** The few icons that words can't replace. */
import type { ReactNode } from 'react'
const I = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">{children}</svg>
export const CloseIcon = () => <I><path d="M6 6l12 12M18 6L6 18" /></I>
export const SoundIcon = ({ off }: { off: boolean }) => <I><path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z" />{off ? <path d="M16.500 9.500l5 5M21.500 9.500l-5 5" /> : <path d="M16 9a4.500 4.500 0 0 1 0 6M18.800 6.500a8.500 8.500 0 0 1 0 11" />}</I>

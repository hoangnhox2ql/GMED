import { format, isValid } from 'date-fns';

/**
 * Format date to dd/MM/yyyy HH:mm:ss
 * 
 * If date is valid, return date in format dd/MM/yyyy HH:mm:ss 
 * 
 * If date is invalid, return 'Invalid date'
 * 
 * If date is not a string, return 'Invalid date'
 * 
 * If date is not a date, return 'Invalid date'
 * @param value - Date to format
 * @returns Formatted date
 */
export const formatDate = (value: string) => {
    const date = new Date(value);
    if (!isValid(date)) return 'Invalid date';
    return format(date, 'dd/MM/yyyy HH:mm:ss');
};
/**
 * 
*/
export const getReturnUrl = () => {
    if (typeof window === 'undefined') return undefined;
    return window.location.pathname + window.location.search;
};
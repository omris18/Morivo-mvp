"use client";
import {createContext,useContext} from 'react';
import bookingLinks from '../functions/bookingLinks';
const BookingContext=createContext({experience:{},familyId:null});
export function BookingProvider({experience,familyId=null,children}){return <BookingContext.Provider value={{experience,familyId}}>{children}</BookingContext.Provider>}
// destination: which destination of a multi-destination trip the link is for - the Booking search
// then uses that destination's dates (functions/bookingLinks.js).
export default function BookingLink({href,destination=null,children,...props}){const {experience,familyId}=useContext(BookingContext);return <a {...props} href={bookingLinks.bookingUrl(href,experience,familyId,destination)}>{children}</a>}

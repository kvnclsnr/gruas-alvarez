import { getContent } from './content';

/*
  THE BUSINESS DETAILS OF `src/data/site/business.md`, WITH EVERY VERSION THE PAGE NEEDS BUILT FROM THEM:
  - THE PHONE: THE CALL LINK (WITH +57, SO IT ALSO WORKS FROM A FOREIGN PHONE), THE VISIBLE NUMBER (317 667 6632) AND THE
    INTERNATIONAL ONE (+573176676632)
  - THE WHATSAPP LINK, WITH THE COUNTRY CODE
  - THE GOOGLE MAPS SEARCH FOR THE NAME AND THE CITY
  - THE SERVICE HOURS AS PEOPLE READ THEM (6:00 A. M.), NEXT TO THE 24-HOUR VALUES FOR <time datetime>
*/

// 3176676632 -> 317 667 6632
const formatPhoneNumber = (digits: string) => `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;

// '06:00' -> '6:00 a. m.'; '19:00' -> '7:00 p. m.'
const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours < 12 ? 'a. m.' : 'p. m.';
  const hoursOnClock = hours % 12 === 0 ? 12 : hours % 12;
  
  return `${hoursOnClock}:${String(minutes).padStart(2, '0')} ${period}`;
};

export const getBusiness = async () => {
  const business = await getContent('business');
  const { number, countryCode } = business.phone;
  const internationalDigits = `${countryCode}${number}`;
  const mapsSearch = new URLSearchParams({ api: '1', query: `${business.name} ${business.city}` });
  
  const internationalNumber = `+${internationalDigits}`;
  
  return {
    ...business,
    
    phone: {
      href: `tel:${internationalNumber}`,
      label: formatPhoneNumber(number),
      international: internationalNumber,
    },
    
    whatsapp: {
      href: `https://wa.me/${internationalDigits}`,
    },
    
    googleMapsHref: `https://www.google.com/maps/search/?${mapsSearch}`,
    
    serviceHours: {
      ...business.serviceHours,
      opensLabel: formatTime(business.serviceHours.opens),
      closesLabel: formatTime(business.serviceHours.closes),
    },
  };
};

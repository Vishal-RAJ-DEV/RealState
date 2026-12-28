type Section = [heading: string, text: string, label: string, href: string];
type Page = {
  group: 'Company' | 'Resources' | 'Legal';
  title: string;
  summary: string;
  sections: Section[];
};

export const pages = {
  about: {
    group: 'Company', title: 'About PropFinder',
    summary: 'Find a flat, a plot or a paying guest room. Save a shortlist and speak directly to the person who listed it.',
    sections: [
      ['Looking for a place?', 'Switch between Buy, Rent and PG. Narrow the results by locality and price, then share a search by copying its address.', 'Explore listings', '/search'],
      ['Have a property to list?', 'Add photos, a description and a price in rupees. Manage inquiries and mark a property as sold or rented from your dashboard.', 'Post a property', '/post'],
      ['What happens after contact?', 'Your message goes to the listing owner. Visits, agreements and payments are arranged directly between you and the owner.', 'Read the guides', '/guides'],
    ],
  },
  careers: {
    group: 'Company', title: 'Careers',
    summary: 'There are no open roles listed on PropFinder at the moment.',
    sections: [
      ['Explore the product', 'Try comparing a rental flat with a PG room on a phone. Notice how the price, room details and available filters change with the listing type.', 'Browse rentals', '/search?type=Rent'],
      ['Applications', 'This site does not accept résumés. Property inquiry forms send your details to individual sellers, so please keep job applications out of those forms.', 'How PropFinder works', '/about'],
    ],
  },
  press: {
    group: 'Company', title: 'Press',
    summary: 'A short product overview for anyone writing about PropFinder.',
    sections: [
      ['Product summary', 'PropFinder is a property search and listing platform. Buyers and renters can compare flats, land and paying guest rooms, save properties and contact listing owners.', 'About the platform', '/about'],
      ['Reading a listing', 'Owners supply listing photos, descriptions and asking prices. Prices use Indian rupees. Monthly rent and a sale price represent different kinds of transactions.', 'See the search experience', '/search'],
      ['Product information', 'The guides explain how discovery and inquiries work. There are no public press releases or official market statistics published here.', 'Browse guides', '/guides'],
    ],
  },
  blog: {
    group: 'Resources', title: 'Property journal',
    summary: 'Practical notes for comparing places and writing clearer listings.',
    sections: [
      ['What does a month in a PG actually cost?', 'Start with the monthly rent. Ask which meals, utilities and maintenance charges are included. List any deposit separately so you can compare move-in costs and recurring costs across rooms.', 'Compare PG rooms', '/search?type=PG'],
      ['When two flats both say 900 sq ft', 'Read the area label before comparing prices. A carpet area describes a different measurement from a built-up area. Ask both owners for the same measurement and compare the usable layout on a visit.', 'Find flats', '/search?type=Buy&propertyType=FLAT'],
      ['Make the first photo count', 'Use daylight and show the room from a doorway. Follow with a second angle, then the kitchen, bathroom and approach. Keep personal documents and faces out of the frame.', 'Create a listing', '/post'],
    ],
  },
  guides: {
    group: 'Resources', title: 'Property guides',
    summary: 'From the first search to a visit, here are the details worth comparing.',
    sections: [
      ['Build a shortlist', 'Choose Buy, Rent or PG. Select the city, open Filters and enter a price range. Sort by price, then use the heart to save each promising listing. Sign in to see the list on another device.', 'Open saved properties', '/saved'],
      ['Compare plots in the same units', 'One square yard equals nine square feet. A 200 square yard plot is 1,800 square feet. Check the dimensions, access road and boundary details with the owner before arranging a visit.', 'Explore plots', '/search?type=Buy&propertyType=PLOT'],
      ['Plan a visit', 'Ask whether the property is still available. Confirm the address, floor, parking and any recurring charges. Use Message on the listing to suggest a time and share a contact number.', 'Browse rentals', '/search?type=Rent'],
      ['Keep a listing current', 'Use the menu beside your listing to edit its details or change its status. Sold and rented listings leave active searches. Mark a listing active again when it becomes available.', 'Open dashboard', '/dashboard'],
    ],
  },
  help: {
    group: 'Resources', title: 'Help center',
    summary: 'Answers about signing in, saved properties, photos and buyer messages.',
    sections: [
      ['Where are my messages?', 'Open Sent inquiries to revisit messages you sent while signed in. Guest messages stay separate even if the email address matches your account.', 'Sent inquiries', '/inquiries'],
      ['How do I add a password after Google sign-in?', 'Sign in with Google and open Account security in your profile. Choose Set password and open the email link in that browser within 15 minutes. You can keep using Google.', 'Account security', '/profile'],
      ['Where is my reset email?', 'For an existing password, use Forgot password and check spam. A reset link expires after 30 minutes. A Google-only account needs a first password before it can use recovery.', 'Request a reset', '/account/forgot'],
      ['Why did my photo fail?', 'Choose up to eight photos. Each file must be JPEG, PNG, WebP, GIF or AVIF, at most 10 MB and within the 40 megapixel limit. Try a smaller export if the photo fails.', 'Post a listing', '/post'],
      ['Where are my inquiries?', 'On your dashboard, the bell opens unread messages. Choose Received Leads and select All inquiries to see older conversations. Set the status to Contacted or Closed as you follow up.', 'See inquiries', '/dashboard#inquiries'],
      ['Why is a saved property missing?', 'Check that you signed in with the same account. A listing removed by its owner is also removed from saved properties.', 'Check saved properties', '/saved'],
    ],
  },
  terms: {
    group: 'Legal', title: 'Terms of use',
    summary: 'How to use PropFinder when listing a property or contacting an owner.',
    sections: [
      ['Listing responsibilities', 'Only post properties you have permission to advertise. Use accurate details, prices and photos you have permission to share. Update availability when a property is sold or rented.', 'Manage listings', '/dashboard'],
      ['Contacting owners', 'Use the contact details for genuine property inquiries. Do not send spam, impersonate someone else or collect contact details for unrelated marketing.', 'How inquiries work', '/help'],
      ['Visits and transactions', 'PropFinder provides listing and contact tools. Check property details, availability and the identity of the other party independently before making commitments. The site does not process property payments.', 'Read the guides', '/guides'],
    ],
  },
  privacy: {
    group: 'Legal', title: 'Privacy notice',
    summary: 'What information the application uses and who can see it.',
    sections: [
      ['Accounts and saved listings', 'PropFinder stores account details, saved listing IDs and sign-in information in PostgreSQL. Password accounts store a password hash. Google sign-in uses your Google identity and profile information.', 'Manage your profile', '/profile'],
      ['What becomes public?', 'Your listing includes the information and photos you publish, along with your name and any public phone number. Listing images are hosted through Cloudinary. Avoid publishing sensitive details in images or descriptions.', 'Review your listings', '/dashboard'],
      ['Buyer inquiries', 'Submitting an inquiry shares your name, email, phone number and message with the listing owner. An inquiry can also be associated with your signed-in account. Owners can manage these messages in their dashboard.', 'Learn about inquiries', '/help'],
      ['Email and sign-in', 'When configured, Resend processes account emails and seller alerts. Account actions also use expiring tokens and request counters. You can edit your name and phone in your profile.', 'Read the cookie notice', '/cookies'],
    ],
  },
  cookies: {
    group: 'Legal', title: 'Cookie notice',
    summary: 'How the application remembers a session and supports sign-in.',
    sections: [
      ['Session cookies', 'Auth.js uses a session cookie to recognize a signed-in browser. Dashboard access, posting and saved properties depend on that session. Sign out on shared devices.', 'Open dashboard', '/dashboard'],
      ['Temporary sign-in data', 'During sign-in, temporary cookies can record where to return and help match a sign-in request to its response. Google may also use cookies when you visit its sign-in service.', 'Sign-in help', '/help'],
      ['Browser controls', 'You can delete this site’s cookies in your browser settings. Clearing them may sign you out. Saved listings remain associated with your account and return after sign-in.', 'Read the privacy notice', '/privacy'],
    ],
  },
} satisfies Record<string, Page>;

export function getPage(slug: string): Page | undefined {
  return Object.hasOwn(pages, slug) ? pages[slug as keyof typeof pages] : undefined;
}

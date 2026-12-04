// The rental agreement the renter accepts when confirming a booking. Each
// version is fixed once published: a new wording gets a new version, so an
// old booking always shows the words that were agreed.

export const AGREEMENT_VERSION = 'RA-2026-12';

export const AGREEMENT_TERMS: Record<string, Array<{ title: string; body: string }>> = {
  'RA-2026-12': [
    {
      title: 'Rent and deposit',
      body: 'The renter pays the rent and the refundable security deposit shown above directly to the lister, by UPI in the app or in cash at pickup. Quickett Rentals does not collect, hold or refund this money. The lister marks each payment as received in the app.',
    },
    {
      title: 'Condition at pickup',
      body: 'The lister takes photos of the item in the app at handover. These photos are the record of the item\'s condition. The renter checks the item at pickup and reports anything wrong in the app within 48 hours.',
    },
    {
      title: 'Using the item',
      body: 'The renter uses the item with care, for its normal use, and does not sell, pawn, lend or rent it to anyone else, or take it out of the city without the lister\'s permission.',
    },
    {
      title: 'Return',
      body: 'The renter returns the item to the lister by the end date, in the same condition as in the handover photos, apart from normal wear. For a late return the renter pays rent for the extra days at the item\'s daily rate, unless both agree otherwise in the chat.',
    },
    {
      title: 'Damage or loss',
      body: 'If the item is damaged, has parts missing or is lost, the renter pays the lister the cost of repair or the fair value of the item, as settled between them with help from Quickett Rentals. The lister may keep part or all of the deposit only to cover this. If the renter does not pay, the lister may take legal action.',
    },
    {
      title: 'Deposit refund',
      body: 'The lister returns the full deposit when the item comes back on time and in the same condition, and marks it as given back in the app.',
    },
    {
      title: 'Cancelling',
      body: 'Either person can cancel in the app before handover. Any money already paid for a cancelled booking is returned in full by the lister.',
    },
    {
      title: 'Problems and Quickett\'s role',
      body: 'Problems are reported in the app under this rental. Quickett Rentals reviews the photos from both sides and helps settle the matter, but is not a party to this agreement. The Quickett Rentals Terms of Use (section 5) also apply.',
    },
    {
      title: 'Law',
      body: 'This agreement is governed by the laws of India. Courts in the lister\'s city have jurisdiction.',
    },
  ],
};

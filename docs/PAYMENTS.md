# Collecting entry fees

Checked December 19, 2026. Not legal advice.

**How it works:** the site never touches money. A league owner lists how they
take payment, players pay from their phone, and the owner records it. Only a
recorded payment makes a team eligible (`src/lib/payments/eligibility.ts`).

| Service    | Their rules on entry fees with cash prizes | Link                                                           | Can it tell us a payment arrived?               |
| ---------- | ------------------------------------------ | -------------------------------------------------------------- | ----------------------------------------------- |
| LeagueSafe | Built for it                               | The league's invite link                                       | No feed found                                   |
| Stripe     | **Banned by name**                         | Not offered                                                    | Yes, but not usable                             |
| PayPal     | Needs prior approval                       | `paypal.me/NAME/20.00USD`                                      | Only through a business checkout, with approval |
| Venmo      | Barred without prior approval              | `venmo.com/NAME?txn=pay&amount=…&note=…` (works, undocumented) | Only through PayPal or Braintree, with approval |
| Cash App   | Unclear                                    | `cash.app/$TAG/20.00` (amount is undocumented)                 | No                                              |
| Zelle      | Unclear, varies by bank                    | None. Copy the email or phone number                           | No                                              |

The rules apply to payments between friends as well; we found no exception for
friendly pools. The likely risk is a limited account, for the owner.

Sources: [Stripe](https://stripe.com/legal/restricted-businesses),
[PayPal policy](https://www.paypal.com/us/legalhub/paypal/acceptableuse-full),
[PayPal help](https://www.paypal.com/us/cshelp/article/what-gambling-activities-does-paypal-prohibit-help391),
[Venmo](https://venmo.com/legal/us-helpful-information),
[Cash App](https://cash.app/legal/us/en-us/acceptable-use-policy),
[LeagueSafe terms](https://www.leaguesafe.com/terms).
We opened the Stripe and Venmo pages twice and confirmed the wording.

Not settled: whether LeagueSafe takes a new playoff league with a January 16
deadline, its current fees (its terms are from 2022), and how the links behave
on real phones.

export interface INewsletterSubscriber {
  _id: string;
  email: string;
  /** Undefined for records that predate the timestamps option. */
  createdAt?: string;
  updatedAt?: string;
}

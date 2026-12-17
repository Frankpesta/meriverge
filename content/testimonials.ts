// Real, permissioned client reviews only (docs/07 §2). Empty → the Testimonials section is hidden.
export type Testimonial = { quote: string; name: string; detail: string };
export const testimonials: Testimonial[] = [];

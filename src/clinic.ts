export interface Service {
  name: string;
  priceLabel: string;
  keywords: string[];
}

export interface ClinicConfig {
  id: string;
  name: string;
  area: string;
  address: string;
  hoursLabel: string;
  closedLabel: string;
  parkingLabel: string;
  insuranceLabel: string;
  services: Service[];
  slots: string[];
  googleReviewUrl: string;
}

/** Fictional demo clinic. Real clinics get their own config row; never hardcode prices elsewhere. */
export const smileCareDental: ClinicConfig = {
  id: "smilecare-demo",
  name: "SmileCare Dental",
  area: "Anna Nagar, Chennai",
  address: "SmileCare Dental, Anna Nagar, Chennai",
  hoursLabel: "Mon–Sat, 10 am–8 pm",
  closedLabel: "Sunday closed",
  parkingLabel: "Two-wheeler parking is available outside the clinic.",
  insuranceLabel: "We can share a bill and reports for insurance claims; please confirm coverage with your insurer.",
  services: [
    { name: "Consultation", priceLabel: "₹500 (adjusted against treatment)", keywords: ["consultation", "consult", "checkup", "check-up"] },
    { name: "Cleaning", priceLabel: "₹1,499", keywords: ["cleaning", "clean", "scaling"] },
    { name: "Filling", priceLabel: "from ₹2,000", keywords: ["filling", "cavity"] },
    { name: "Root canal", priceLabel: "from ₹6,500", keywords: ["root canal", "rct"] },
    { name: "Braces consult", priceLabel: "free on Saturdays", keywords: ["braces", "aligner", "aligners"] },
  ],
  slots: ["10:30 am", "12:00 pm", "4:00 pm", "5:30 pm", "7:00 pm"],
  googleReviewUrl: "https://example.com/google-review",
};

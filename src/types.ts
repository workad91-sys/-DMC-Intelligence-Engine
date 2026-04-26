export interface Provider {
  id: string;
  name: string;
  type: 'accommodation' | 'transport' | 'tour_operator' | 'guide' | 'experience' | 'hidden_gem' | 'workshop' | 'influencer' | 'private_transfer';
  category?: string; // e.g. "Pottery", "Cooking", "Hiking"
  description: string;
  location: string;
  city: string;
  neighborhood?: string;
  country: string;
  continent: string;
  rating: number;
  priceRange: string;
  tags: string[];
  imageUrl?: string;
  vlogUrl?: string;
  socialLinks?: {
    facebook?: string;
    googleMaps?: string;
    instagram?: string;
    tiktok?: string;
    youtube?: string;
    linkedin?: string;
    twitter?: string;
  };
  qualityScore: number;
  sentimentScore: number;
  isHiddenGem: boolean;
  sourcePlatform?: string;
  sourceUrl?: string;
  secondaryLinks?: string[];
  contactLink?: string;
  reviews?: {
    count: number;
    highlights: string[];
  };
  contactDetails?: {
    phone?: string;
    email?: string;
    website?: string;
    address?: string;
  };
  popularityIndicators?: {
    instagramFollowers?: number;
    tiktokViews?: string;
    facebookCheckins?: number;
    youtubeSubscribers?: number;
    engagementRate?: number;
  };
  guideProfile?: {
    languages: string[];
    yearsExperience: number;
    specialty: string;
    bio: string;
  };
  // New Filter Fields
  groupType?: 'Individual' | 'Couples' | 'Family' | 'Friends' | 'Corporate / Groups';
  accommodationType?: 'Hotel' | 'Hostel' | 'Resort' | 'Cabin' | 'Apartment' | 'Villa' | 'Boutique Stay' | 'Glamping' | 'Guesthouse' | 'Hacienda';
  experienceType?: 'Adventure' | 'Cultural' | 'Gastronomic / Food' | 'Wellness' | 'Nature' | 'Entertainment' | 'Educational' | 'Luxury' | 'Family-friendly';
  tourOperatorType?: 'Private tours' | 'Group tours' | 'Luxury tours' | 'Budget tours' | 'Adventure tours' | 'Cultural tours' | 'Eco tours' | 'Custom tours';
  guideExpertise?: 'Historical expert' | 'Cultural expert' | 'Adventure guide' | 'Food guide' | 'Nature guide' | 'Photographer guide' | 'Language specialist' | 'Local insider';
  workshopType?: 'Cooking workshop' | 'Art workshop' | 'Craft workshop' | 'Photography workshop' | 'Cultural workshop' | 'Wellness workshop' | 'Skills workshop';
  hiddenGemType?: 'Hidden gem accommodation' | 'Hidden gem restaurant' | 'Hidden gem experience' | 'Hidden gem attraction' | 'Hidden gem local business';
  price?: 'Budget' | 'Mid-range' | 'Luxury' | 'Custom price range';
  duration?: string;
  indoorOutdoor?: 'Indoor' | 'Outdoor' | 'Mixed';
  // Private Transfer Fields
  transferType?: 'Airport transfer' | 'City transfer' | 'Intercity transfer' | 'Chauffeur service' | 'Hourly driver' | 'Luxury transfer' | 'Group transfer' | 'VIP transfer';
  vehicleType?: 'Sedan' | 'SUV' | 'Van' | 'Minibus' | 'Luxury car' | 'Electric vehicle';
  capacity?: '1–3 passengers' | '4–6 passengers' | '7–10 passengers' | '10+ passengers';
  transferOptions?: string[]; // Meet & greet, English-speaking driver, etc.
  // Influencer Fields
  sector?: string;
  subSector?: string;
  platform?: string[];
  influenceLevel?: string;
  contentType?: string[];
  engagementRate?: number;
  avgLikes?: number;
  avgComments?: number;
  postFrequency?: string;
  audienceDemographics?: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  activities: {
    time: string;
    description: string;
    providerId?: string;
    location?: string;
    imageUrl?: string;
  }[];
}

export interface Itinerary {
  id: string;
  title: string;
  destination: string;
  duration: number;
  budget: string;
  days: ItineraryDay[];
  branding?: AgencyBranding;
}

export interface AgencyBranding {
  name: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
}

export interface SearchQuery {
  continent?: string;
  country?: string;
  city?: string;
  destination: string; // fallback/combined
  serviceType?: string;
  category?: string;
  budget?: string;
  duration?: number;
}

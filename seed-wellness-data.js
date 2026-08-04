// seed-wellness-data.js - Seeds ALL scraped WellnessExclusive data into ABLE MongoDB
require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const MONGODB_URI = process.env.MONGODB_URI;

const MarketplaceListingSchema = new mongoose.Schema({
  name: String, title: String, bio: String, specialties: [String],
  city: String, category: String, sourceUrl: String, rating: Number,
  featured: Boolean, image: String, isActive: { type: Boolean, default: true },
  isVerified: { type: Boolean, default: false }, source: { type: String, default: 'wellnessexclusive' },
  createdAt: { type: Date, default: Date.now }
});

const TherapyCategorySchema = new mongoose.Schema({
  slug: { type: String, unique: true }, name: String, icon: String,
  description: String, subCategories: [String], practitionerCount: Number,
  isActive: { type: Boolean, default: true }, order: Number,
  createdAt: { type: Date, default: Date.now }
});

const ConditionMappingSchema = new mongoose.Schema({
  slug: String, name: String, description: String, keywords: [String],
  recommendedTherapies: [String], createdAt: { type: Date, default: Date.now }
});

const MarketplaceListing = mongoose.model('MarketplaceListing', MarketplaceListingSchema);
const TherapyCategory = mongoose.model('TherapyCategory', TherapyCategorySchema);
const ConditionMapping = mongoose.model('ConditionMapping', ConditionMappingSchema);

const PRACTITIONERS = JSON.parse(fs.readFileSync(path.join(__dirname, 'scraped_data/practitioners_clean.json'), 'utf-8'));

const THERAPY_CATEGORIES = [
  { slug: 'chakra-healing', name: 'Chakra Healing', icon: '??', order: 1, description: 'Chakra healing focuses on balancing the 7 energy centers of the body from Root to Crown. When chakras are blocked or misaligned it manifests as emotional, physical or spiritual imbalance. Our practitioners use crystals, sound, Reiki and meditation to restore your energy flow.', subCategories: ['Sahasrara Crown Chakra', 'Ajna Third Eye Chakra', 'Vishuddhi Throat Chakra', 'Anahata Heart Chakra', 'Manipura Solar Plexus Chakra', 'Swadhisthana Sacral Chakra', 'Muladhara Root Chakra'] },
  { slug: 'reiki', name: 'Reiki', icon: '?', order: 2, description: 'Reiki is a Japanese energy healing technique where practitioners channel universal life force energy through their hands to promote healing, relaxation and stress reduction. Available as in-person or distance healing sessions.', subCategories: ['Usui Reiki', 'Jikiden Reiki', 'Karuna Reiki', 'Karmic Reiki', 'Crystal Reiki', 'Money Reiki', 'Jesus Reiki', 'Distance Reiki Healing'] },
  { slug: 'nlp', name: 'NLP (Neurolinguistic Programming)', icon: '??', order: 3, description: 'NLP is a powerful psychological approach that examines the connections between neurological processes, language, and behavioral patterns. Used to eliminate phobias, build confidence, improve communication, boost business productivity and create lasting positive change.', subCategories: ['NLP Practitioner Training', 'New Code NLP', 'NLP Master Practitioner', 'NLP for Business', 'NLP Emotional Intelligence', 'NLP Leadership', 'NLP for Entrepreneurs', 'Rapport Building with NLP'] },
  { slug: 'theta-healing', name: 'Theta Healing', icon: '??', order: 4, description: 'Theta Healing is a meditation technique and spiritual philosophy that focuses on accessing the Theta brain wave state to reprogram limiting beliefs at a subconscious level. Certified internationally with Basic DNA, Advanced DNA and Manifesting Abundance courses.', subCategories: ['Basic DNA Theta Healing', 'Advanced DNA Theta Healing', 'Manifesting and Abundance', 'ThetaHealing Workshops', 'Digging for Core Beliefs', 'Theta Healing Certification'] },
  { slug: 'tarot', name: 'Tarot & Astrology', icon: '??', order: 5, description: 'Our expert Tarot readers and Astrologers provide deep insight into relationships, career, finances and personal growth. Sessions available for love, money, health and general guidance with online readings also available.', subCategories: ['Tarot for Relationships', 'Financial Guidance Tarot', 'Health Wellness Tarot', 'Love Tarot', 'Online Tarot Reading', 'Osho Zen Tarot', 'Vedic Astrology', 'Business Astrology'] },
  { slug: 'akashic-records', name: 'Akashic Records', icon: '??', order: 6, description: 'Akashic Records are the energetic record of your soul journey across all lifetimes. Reading these records can reveal karmic blockages, relationship patterns, financial blocks and your soul true purpose, enabling profound healing and clarity.', subCategories: ['Akashic Records Reading', 'Clear Karmic Blockages', 'Relationship Guidance', 'Financial Growth Reading', 'Akashic Records Course', 'Past Life Karma Healing'] },
  { slug: 'meditation', name: 'Meditation', icon: '??', order: 7, description: 'Meditation practices ranging from traditional mindfulness to advanced energy meditations. Includes Full Moon and New Moon meditation circles, Twin Hearts meditation, Pyramid meditation, Quantum Jumping and Osho Zen practices.', subCategories: ['Mindfulness Meditation', 'Twin Hearts Meditation', 'Full Moon Meditation', 'New Moon Meditation', 'Pyramid Meditation', 'Quantum Jumping Meditation', 'Guided Meditation'] },
  { slug: 'hypnotherapy', name: 'Hypnotherapy', icon: '??', order: 8, description: 'Hypnotherapy uses the relaxed focused state of hypnosis to access the subconscious mind and create positive change. Effective for breaking habits, managing stress, healing trauma, past life regression and HypnoBirthing.', subCategories: ['Clinical Hypnotherapy', 'Hypnotherapy for Habits', 'Past Life Regression', 'HypnoBirthing', 'Hypnotherapy Certification', 'Subconscious Reprogramming'] },
  { slug: 'pranic-healing', name: 'Pranic Healing', icon: '??', order: 9, description: 'Pranic Healing is an energy healing system that uses prana or life energy to cleanse, energize and balance the body energy field. Pranic Psychotherapy addresses emotional and psychological issues through energy work without drugs or physical contact.', subCategories: ['Basic Pranic Healing', 'Advanced Pranic Healing', 'Pranic Psychotherapy', 'Pranic Crystal Healing', 'Twin Hearts Meditation', 'Self Pranic Healing'] },
  { slug: 'crystal-healing', name: 'Crystal Healing', icon: '??', order: 10, description: 'Crystal healing uses the vibrational energy of crystals and gemstones to balance the body energy centres and promote healing. Includes crystal reiki, crystal ball gazing and crystal master teacher training.', subCategories: ['Crystal Reiki', 'Crystal Ball Gazing', 'Chakra Crystal Healing', 'Crystal Master Teacher', 'Crystal Therapy Sessions'] },
  { slug: 'sound-healing', name: 'Sound Healing', icon: '??', order: 11, description: 'Sound healing uses vibration and frequency to bring the body into a state of deep relaxation and healing. Includes Tibetan Singing Bowls, Gong Bath, Sound Bath and Tuning Fork therapy sessions and courses.', subCategories: ['Tibetan Singing Bowls', 'Sound Bath Healing', 'Gong Bath Therapy', 'Tuning Fork Healing', 'Sound Healing Course', 'Sound Healing for Chakras'] },
  { slug: 'angel-healing', name: 'Angel Healing', icon: '??', order: 12, description: 'Angel healing connects you with the angelic realm for guidance, healing and protection. Includes Angel Card Reading, Certified Angel Healing courses from Diana Cooper Foundation School and Angel Therapy sessions.', subCategories: ['Angel Card Reading', 'Angel Healing Therapy', 'Certified Angel Course', 'Diana Cooper Foundation', 'Archangel Healing', 'Angel Guidance Sessions'] },
  { slug: 'ayurveda', name: 'Ayurveda', icon: '??', order: 13, description: 'Ayurveda is India ancient 5000-year-old holistic healing system that uses natural herbs, diet, lifestyle and treatments to restore balance and prevent disease. Includes consultations, treatments and natural product recommendations.', subCategories: ['Ayurvedic Consultation', 'Panchakarma', 'Herbal Treatments', 'Ayurvedic Diet', 'Marma Therapy', 'Natural Remedies'] },
  { slug: 'yoga', name: 'Yoga', icon: '?????', order: 14, description: 'Yoga classes covering all major styles from Hatha and Ashtanga to Vinyasa, Power Yoga, Pre-Natal Yoga, Kids Yoga and Pranayama. Also includes meditation, sound healing and naturopathy for complete wellbeing.', subCategories: ['Hatha Yoga', 'Ashtanga Yoga', 'Vinyasa Yoga', 'Power Yoga', 'Pre-Natal Yoga', 'Kids Yoga', 'Pranayama', 'Yoga Meditation Combined'] },
  { slug: 'shamanism', name: 'Shamanism', icon: '??', order: 15, description: 'Shamanic healing addresses the spiritual dimension of illness and life challenges. Practitioners use ancient shamanic techniques to retrieve lost soul parts, clear ancestral patterns and connect you with your life purpose and direction.', subCategories: ['Soul Retrieval', 'Shamanic Journey', 'Ancestral Healing', 'Life Purpose Through Shamanism', 'Shamanic Course', 'Spirit Communication'] },
  { slug: 'access-bars', name: 'Access Bars & Consciousness', icon: '??', order: 16, description: 'Access Bars is a gentle hands-on technique where 32 points on the head are lightly touched to release the electromagnetic charge of thoughts, feelings and emotions that limit you. The Foundation class and advanced body processes are also available.', subCategories: ['Access Bars Session', 'Access Consciousness Foundation', 'Access Body Processes', 'Access Energetic Facelift', 'Access Vision Correction', 'Access Talk to Entities'] },
  { slug: 'family-constellation', name: 'Family Constellation', icon: '????????', order: 17, description: 'Family Constellation therapy reveals hidden dynamics in family systems that influence individual behavior, relationships and health across generations. Group sessions and individual work available to heal inherited trauma patterns.', subCategories: ['Family Constellation Group', 'Systemic Constellations', 'Individual Constellation Work', 'Ancestral Patterns', 'Generational Trauma Healing'] },
  { slug: 'law-of-attraction', name: 'Law of Attraction', icon: '??', order: 18, description: 'Law of Attraction coaching teaches you to align your thoughts, emotions and actions with your desires to manifest the life you want including abundance, relationships, health and success. Basic and Advanced coaching programs available.', subCategories: ['LOA Basic Coaching', 'LOA Advanced Coaching', 'Manifesting Abundance', 'Mindset Reprogramming', 'Visualization Techniques', 'Prosperity Coaching'] },
  { slug: 'past-life-regression', name: 'Past Life Regression', icon: '?', order: 19, description: 'Past Life Regression uses deep relaxation and guided visualization to access memories from past lives that may be affecting your current health, relationships and spiritual growth. Certification courses and individual sessions available.', subCategories: ['Past Life Regression Session', 'Life Between Lives Therapy', 'Age Regression', 'PLR Certification Course', 'Inner Child Healing'] },
  { slug: 'aromatherapy', name: 'Aromatherapy', icon: '??', order: 20, description: 'Aromatherapy uses essential oils extracted from plants to promote physical and emotional health. Sessions combine therapeutic massage with carefully selected essential oil blends tailored to your specific wellness needs.', subCategories: ['Essential Oil Therapy', 'Aromatherapy Massage', 'Therapeutic Blending', 'Stress Relief Aromatherapy'] },
  { slug: 'numerology', name: 'Numerology', icon: '??', order: 21, description: 'Numerology is the study of the mystical relationship between numbers and life events. A numerology reading reveals your life path, destiny number and personal year cycles to help you make empowered decisions.', subCategories: ['Life Path Reading', 'Destiny Number Analysis', 'Personal Year Forecast', 'Name Numerology', 'Business Numerology'] },
  { slug: 'quantum-healing', name: 'Quantum Healing', icon: '??', order: 22, description: 'Quantum healing modalities work at the quantum level of consciousness to create rapid shifts in physical, emotional and spiritual wellbeing. Includes Quantum Touch, Quantum Jumping Meditation and Quantum Core Two Point Method.', subCategories: ['Quantum Touch Healing', 'Quantum Jumping Meditation', 'Quantum Core Two Point', 'Quantum Field Healing'] },
  { slug: 'eft', name: 'EFT (Emotional Freedom Technique)', icon: '??', order: 23, description: 'EFT Tapping is a powerful evidence-based technique that combines acupressure tapping on meridian points with psychological techniques to rapidly release negative emotions, trauma, phobias and limiting beliefs.', subCategories: ['Basic EFT Tapping', 'Advanced EFT', 'EFT for Trauma', 'EFT for Phobias', 'EFT Certification Course'] },
  { slug: 'physiotherapy', name: 'Physiotherapy', icon: '??', order: 24, description: 'Expert physiotherapy combining modern evidence-based treatment with holistic approaches to rehabilitate injuries, manage chronic pain, improve mobility and restore physical function for optimal health.', subCategories: ['Sports Physiotherapy', 'Orthopedic Rehab', 'Chronic Pain Management', 'Posture Correction', 'Manual Therapy'] },
  { slug: 'cupping-therapy', name: 'Cupping Therapy', icon: '??', order: 25, description: 'Cupping therapy is an ancient form of alternative medicine where cups create suction on the skin to increase blood flow, reduce inflammation, relieve muscle tension and promote cell repair and deep relaxation.', subCategories: ['Dry Cupping', 'Wet Cupping', 'Facial Cupping', 'Sports Cupping', 'Cupping for Back Pain'] }
];

const CONDITION_MAPPINGS = [
  { slug: 'anxiety', name: 'Anxiety & Stress', description: 'Feeling overwhelmed anxious or stressed', keywords: ['anxious','stress','worry','overwhelmed','panic'], recommendedTherapies: ['Meditation', 'Hypnotherapy', 'Pranic Healing', 'EFT (Emotional Freedom Technique)', 'Theta Healing'] },
  { slug: 'depression', name: 'Depression & Low Mood', description: 'Feeling low hopeless or emotionally numb', keywords: ['depressed','sad','hopeless','empty','low mood'], recommendedTherapies: ['Reiki', 'NLP (Neurolinguistic Programming)', 'Theta Healing', 'Family Constellation', 'Sound Healing'] },
  { slug: 'sleep', name: 'Sleep Issues', description: 'Trouble sleeping insomnia or restless nights', keywords: ['sleep','insomnia','tired','exhausted','rest'], recommendedTherapies: ['Meditation', 'Reiki', 'Sound Healing', 'Aromatherapy', 'Pranic Healing'] },
  { slug: 'relationship', name: 'Relationship Problems', description: 'Challenges in relationships or feeling lonely', keywords: ['relationship','lonely','breakup','partner','love','connection'], recommendedTherapies: ['Family Constellation', 'Akashic Records', 'NLP (Neurolinguistic Programming)', 'Theta Healing', 'Tarot & Astrology'] },
  { slug: 'trauma', name: 'Trauma & Past Wounds', description: 'Healing from trauma abuse or difficult past events', keywords: ['trauma','abuse','hurt','past','wound','ptsd'], recommendedTherapies: ['Family Constellation', 'Past Life Regression', 'EFT (Emotional Freedom Technique)', 'Shamanism', 'Theta Healing'] },
  { slug: 'life-purpose', name: 'Lost & Lacking Purpose', description: 'Feeling lost directionless or without purpose', keywords: ['lost','purpose','direction','meaning','confused','stuck'], recommendedTherapies: ['Shamanism', 'Akashic Records', 'Law of Attraction', 'Numerology', 'Tarot & Astrology'] },
  { slug: 'abundance', name: 'Financial & Abundance Blocks', description: 'Money blocks financial stress or lack mentality', keywords: ['money','financial','abundance','wealth','broke','debt'], recommendedTherapies: ['Law of Attraction', 'Akashic Records', 'Theta Healing', 'NLP (Neurolinguistic Programming)', 'Numerology'] },
  { slug: 'self-love', name: 'Self-Worth & Confidence', description: 'Low self-esteem or difficulty loving yourself', keywords: ['confidence','self-esteem','love myself','worth','insecure'], recommendedTherapies: ['NLP (Neurolinguistic Programming)', 'EFT (Emotional Freedom Technique)', 'Reiki', 'Law of Attraction', 'Hypnotherapy'] },
  { slug: 'physical-pain', name: 'Physical Pain & Tension', description: 'Chronic pain body tension or physical discomfort', keywords: ['pain','tension','body','headache','backache','physical'], recommendedTherapies: ['Physiotherapy', 'Pranic Healing', 'Cupping Therapy', 'Reiki', 'Sound Healing'] },
  { slug: 'spiritual', name: 'Spiritual Growth', description: 'Seeking deeper spiritual connection or awakening', keywords: ['spiritual','awakening','soul','higher self','consciousness'], recommendedTherapies: ['Chakra Healing', 'Shamanism', 'Akashic Records', 'Theta Healing', 'Angel Healing'] },
  { slug: 'addiction', name: 'Addiction & Habits', description: 'Breaking bad habits or addictions', keywords: ['addiction','habit','quit','smoking','alcohol','dependency'], recommendedTherapies: ['Hypnotherapy', 'NLP (Neurolinguistic Programming)', 'EFT (Emotional Freedom Technique)', 'Pranic Healing', 'Theta Healing'] },
  { slug: 'grief', name: 'Grief & Loss', description: 'Processing the death of a loved one or major loss', keywords: ['grief','loss','death','mourning','bereaved'], recommendedTherapies: ['Family Constellation', 'Reiki', 'Sound Healing', 'Angel Healing', 'Shamanism'] },
  { slug: 'anger', name: 'Anger & Emotional Control', description: 'Difficulty managing anger or strong emotions', keywords: ['angry','rage','temper','frustrated','emotional'], recommendedTherapies: ['NLP (Neurolinguistic Programming)', 'EFT (Emotional Freedom Technique)', 'Pranic Healing', 'Meditation', 'Access Bars & Consciousness'] },
  { slug: 'career', name: 'Career & Business Growth', description: 'Feeling stuck in career or wanting to grow your business', keywords: ['career','job','business','work','promotion','success'], recommendedTherapies: ['NLP (Neurolinguistic Programming)', 'Law of Attraction', 'Numerology', 'Theta Healing', 'Akashic Records'] },
  { slug: 'energy', name: 'Low Energy & Fatigue', description: 'Feeling drained low energy or constantly fatigued', keywords: ['tired','fatigue','energy','drained','exhausted','lethargic'], recommendedTherapies: ['Pranic Healing', 'Reiki', 'Chakra Healing', 'Ayurveda', 'Yoga'] },
  { slug: 'palpitation', name: 'Heart Palpitations', description: 'Heart racing palpitations or cardiac anxiety', keywords: ['palpitation','heart','racing','skipping','flutter'], recommendedTherapies: ['Pranic Healing', 'Meditation', 'Reiki', 'Ayurveda'] },
  { slug: 'parenting', name: 'Parenting Challenges', description: 'Difficulties with parenting or connecting with children', keywords: ['parenting','child','parent','kids','family','mother','father'], recommendedTherapies: ['Family Constellation', 'NLP (Neurolinguistic Programming)', 'EFT (Emotional Freedom Technique)', 'Theta Healing'] }
];

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected!');

  console.log('\n=== Seeding Practitioners into Marketplace ===');
  await MarketplaceListing.deleteMany({ source: 'wellnessexclusive' });
  const practitionerDocs = PRACTITIONERS.map(p => ({ ...p, rating: parseFloat(p.rating), source: 'wellnessexclusive', isActive: true }));
  await MarketplaceListing.insertMany(practitionerDocs);
  console.log('Inserted', practitionerDocs.length, 'practitioners');

  console.log('\n=== Seeding Therapy Categories ===');
  await TherapyCategory.deleteMany({});
  await TherapyCategory.insertMany(THERAPY_CATEGORIES);
  console.log('Inserted', THERAPY_CATEGORIES.length, 'therapy categories');

  console.log('\n=== Seeding Condition Mappings ===');
  await ConditionMapping.deleteMany({});
  await ConditionMapping.insertMany(CONDITION_MAPPINGS);
  console.log('Inserted', CONDITION_MAPPINGS.length, 'condition mappings');

  console.log('\nALL DATA SEEDED SUCCESSFULLY!');
  await mongoose.disconnect();
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });

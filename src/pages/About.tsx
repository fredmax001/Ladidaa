import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Globe,
  Sparkles,
  Calendar,
  MapPin,
  Mic2,
  Compass,
  Heart,
} from 'lucide-react';

const About = () => {
  const pillars = [
    {
      icon: Calendar,
      title: 'Event Organizers',
      description:
        'We give event organizers the opportunity to promote their events and reach audiences effortlessly.',
    },
    {
      icon: Mic2,
      title: 'Artists',
      description:
        'We help artists showcase their talent and build meaningful professional connections across the industry.',
    },
    {
      icon: MapPin,
      title: 'Venues',
      description:
        'We enable venues to present their spaces, experiences, and offerings to a wider audience.',
    },
  ];

  const values = [
    {
      icon: Sparkles,
      title: 'Enjoyment',
      description:
        'Life is meant to be enjoyed, and discovering great experiences should be easier for everyone.',
    },
    {
      icon: Heart,
      title: 'Cultural Roots',
      description:
        'Inspired by the spirit of enjoyment and our Sierra Leonean cultural roots, bringing warmth and vibrancy to every connection.',
    },
    {
      icon: Users,
      title: 'Meaningful Connections',
      description:
        'Making entertainment discovery more accessible, professional opportunities easier to find, and industry connections more meaningful.',
    },
    {
      icon: Globe,
      title: 'Global Outlook',
      description:
        'Starting with a focused presence in China, connecting entertainment communities across cities and eventually around the world.',
    },
  ];

  return (
    <div className="min-h-dvh pt-20 bg-[#fffacd] dark:bg-black text-black dark:text-white">
      {/* Hero Section */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0">
          <div
            className="w-full h-full opacity-15"
            style={{
              backgroundImage: 'radial-gradient(#b81104 1px, transparent 1px)',
              backgroundSize: '30px 30px',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#000000] via-transparent to-[#000000]" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-block text-[#b81104] text-sm font-semibold tracking-widest uppercase mb-4">
              About LADIDA
            </span>
            <h1 className="text-5xl md:text-7xl font-display text-black dark:text-white mb-6">
              Life is for <span className="text-[#b81104]">Enjoying.</span>
            </h1>
            <p className="text-black/75 dark:text-gray-300 text-lg md:text-xl max-w-3xl mx-auto leading-relaxed">
              LADIDA is an entertainment and experiences platform built around one simple belief:
              life is meant to be enjoyed, and discovering great experiences should be easier.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Story & Vision */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass rounded-2xl p-8 border border-[#b81104]/15 dark:border-white/10 space-y-5 text-black/75 dark:text-gray-300 text-base md:text-lg leading-relaxed"
          >
            <p>
              Inspired by the spirit of enjoyment and our Sierra Leonean cultural roots, LADIDA brings
              people, creativity and entertainment together through technology.
            </p>
            <p>
              We are building a connected platform where people can discover events, explore
              entertainment experiences, connect with artists and find places worth experiencing.
            </p>
            <p>
              Our ambition goes beyond event listings and ticketing. We want to make entertainment
              discovery more accessible, professional opportunities easier to find, and connections
              within the entertainment industry more meaningful.
            </p>
            <p>
              Starting with a focused presence in China, LADIDA is being developed with an
              international outlook and the ambition to connect entertainment communities across
              cities and eventually around the world.
            </p>
            <p className="text-black dark:text-white font-semibold pt-2">
              We believe technology should bring people closer to the experiences they love.
            </p>
            <p className="text-[#b81104] font-display text-xl pt-1">
              LADIDA. Life is for Enjoying.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Three Core Pillars */}
      <section className="py-20 bg-[#fffacd] dark:bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <motion.span
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="inline-block text-[#b81104] text-sm font-medium tracking-wider uppercase mb-3"
            >
              Connected Industry
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-3xl md:text-4xl font-display text-black dark:text-white mb-4"
            >
              AT THE HEART OF <span className="text-[#b81104]">LADIDA</span>
            </motion.h2>
            <p className="text-black/65 dark:text-gray-400 max-w-2xl mx-auto">
              A professional ecosystem connecting three important parts of the entertainment industry.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {pillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  viewport={{ once: true }}
                  className="glass rounded-2xl p-8 border border-[#b81104]/15 dark:border-white/10 hover:border-[#b81104]/40 transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#b81104]/15 flex items-center justify-center text-[#b81104] mb-5">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-black dark:text-white mb-3">{pillar.title}</h3>
                  <p className="text-black/65 dark:text-gray-400 text-sm leading-relaxed">{pillar.description}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((val, idx) => {
              const Icon = val.icon;
              return (
                <motion.div
                  key={val.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  viewport={{ once: true }}
                  className="glass rounded-2xl p-6 border border-[#b81104]/15 dark:border-white/10"
                >
                  <Icon className="w-6 h-6 text-[#b81104] mb-4" />
                  <h3 className="text-lg font-semibold text-black dark:text-white mb-2">{val.title}</h3>
                  <p className="text-black/65 dark:text-gray-400 text-sm leading-relaxed">{val.description}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Founder Section */}
      <section className="py-20 bg-[#fffacd] dark:bg-black">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="inline-block text-[#b81104] text-sm font-medium tracking-wider uppercase mb-3">
              Leadership
            </span>
            <h2 className="text-3xl md:text-4xl font-display text-black dark:text-white">
              MEET THE <span className="text-[#b81104]">FOUNDER</span>
            </h2>
          </div>

          <div className="glass rounded-2xl p-8 md:p-10 border border-[#b81104]/15 dark:border-white/10 grid md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-5">
              <div className="aspect-[3/4] rounded-2xl overflow-hidden">
                <img
                  src="/fred_max_portrait.jpg"
                  alt="Frederick Julian Max-Macauley"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="md:col-span-7 space-y-4">
              <h3 className="text-2xl font-display text-black dark:text-white">
                FREDERICK JULIAN MAX-MACAULEY
              </h3>
              <p className="text-[#b81104] text-sm font-medium uppercase tracking-wider">
                Founder of LADIDA · Also Known as Fred Max
              </p>
              <p className="text-black/75 dark:text-gray-300 text-sm md:text-base leading-relaxed">
                Frederick Julian Max-Macauley is the founder of LADIDA. A computer scientist,
                software developer, entrepreneur, creative technologist, graphic designer, and
                music producer, he created LADIDA around a simple vision: using technology to bring
                people closer to great experiences, creativity, and enjoyment.
              </p>
              <p className="text-black/65 dark:text-gray-400 text-sm md:text-base leading-relaxed">
                Rooted in Sierra Leonean culture and built with a global perspective starting in
                China, LADIDA reflects his commitment to making entertainment discovery more
                accessible and creating meaningful opportunities for organizers, artists, and venues.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Compass className="w-10 h-10 text-[#b81104] mx-auto mb-4" />
          <h2 className="text-3xl font-display text-black dark:text-white mb-4">
            LADIDA. Life is for <span className="text-[#b81104]">Enjoying.</span>
          </h2>
          <p className="text-black/65 dark:text-gray-400 mb-8 max-w-xl mx-auto">
            Explore events, discover venues, and connect with artists across your city.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/events"
              className="px-6 py-3 rounded-xl bg-[#b81104] text-[#fffacd] font-bold hover:bg-[#960e03] transition-colors"
            >
              Explore Events
            </Link>
            <Link
              to="/contact"
              className="px-6 py-3 rounded-xl bg-[#efe6a8] dark:bg-white/10 text-black dark:text-white font-semibold hover:bg-white/15 transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;

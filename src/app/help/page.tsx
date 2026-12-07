'use client';

import React from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { Icons } from '../../components/ui/Icons';

export default function HelpPage() {
  const faqs = [
    {
      q: 'How long does AI batting gesture analysis take?',
      a: 'Individual analysis takes approximately 30 to 60 seconds depending on video length. Once processed, your pose landmarks and scorecard render immediately.',
    },
    {
      q: 'What is the best camera angle for recording shots?',
      a: 'Position your mobile camera or tripod directly front-on down the pitch crease, ensuring your entire body from head to shoes is visible during the stance, swing, and follow-through.',
    },
    {
      q: 'Who has access to my practice videos?',
      a: 'Your practice delivery videos and AI analysis reports are strictly scoped to your authenticated Player account.',
    },
    {
      q: 'How are the technique metrics calculated?',
      a: 'The neural pose detection engine tracks 33 anatomical keypoints (head dip, shoulder line, high elbow angle, hip torque, front knee flexion, and bat trajectory vector) and compares them with reference biomechanics.',
    },
  ];

  return (
    <AppLayout title="Help & support" requireAuth={false}>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Help & Frequently Asked Questions
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Answers to common questions regarding video capture, pose tracking, and practice sessions.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* FAQ List (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            {faqs.map((f, i) => (
              <div key={i} className="card-base space-y-2">
                <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-[#6AEB87]/20 text-[#6AEB87] text-xs font-bold flex items-center justify-center">
                    Q
                  </span>
                  <span>{f.q}</span>
                </h3>
                <p className="text-xs sm:text-sm text-[#8FA3B8] pl-7 leading-relaxed">
                  {f.a}
                </p>
              </div>
            ))}
          </div>

          {/* Contact Support Card (1 col) */}
          <div className="card-base space-y-4 h-fit">
            <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
              <Icons.Help size={18} className="text-[#6AEB87]" />
              Contact Support
            </h3>
            <p className="text-xs text-[#C6D2E0] leading-relaxed">
              Encountering issues with video recording or session uploads? Our support team is ready to assist.
            </p>

            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)]">
              <span className="text-xs text-[#8FA3B8] block">Email Support</span>
              <span className="text-sm font-bold text-[#6AEB87]">support@battingcraft.app</span>
            </div>

            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)]">
              <span className="text-xs text-[#8FA3B8] block">Hours</span>
              <span className="text-xs text-[#F2F5F7] font-medium">Monday – Saturday · 8am – 8pm PKT</span>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

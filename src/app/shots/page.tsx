'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AppLayout } from '../../components/layout/AppLayout';
import { databaseService } from '../../services/database.service';
import { Shot } from '../../types';
import { SHOTS } from '../../constants/mockData';
import { Icons } from '../../components/ui/Icons';

export default function ShotsPage() {
  // Initialize with the 5 supported shots (strictly excluding Cut Shot)
  const [shots, setShots] = useState<Shot[]>(() =>
    SHOTS.filter((s) => s.id !== 'cut-shot' && !s.name.toLowerCase().includes('cut'))
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    databaseService
      .getShots()
      .then((liveShots) => {
        if (active && liveShots.length > 0) {
          setShots(liveShots);
        }
      })
      .catch(() => {
        // Retain verified fallback shots if database is offline
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <AppLayout title="Shot library">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Cricket Shot Library
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Pick a shot to study reference mechanics, joint angles, and key coaching points.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {shots.map((s) => (
            <Link
              key={s.id}
              href={`/shots/${s.id}`}
              className="card-base hover:border-[#6AEB87] transition-all transform hover:-translate-y-1 group flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] mb-3 group-hover:scale-110 transition-transform">
                  <Icons.CricketBat size={20} />
                </div>
                <h3 className="text-lg font-bold text-[#F2F5F7] group-hover:text-[#6AEB87] transition-colors">
                  {s.name}
                </h3>
                <p className="text-sm text-[#8FA3B8] mt-1 line-clamp-2">
                  {s.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[rgba(143,163,184,0.12)] flex items-center justify-between text-xs text-[#6AEB87] font-semibold">
                <span>View technique guide</span>
                <span>→</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}

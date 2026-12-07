'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '../../components/layout/AppLayout';
import { useApp } from '../../context/AppContext';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import { normalizeProfileBattingType } from '../../utils/playerStats';

export default function ProfilePage() {
  const router = useRouter();
  const { user, updateUserProfile, showToast, logout } = useApp();

  // Personal Info State
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [personalError, setPersonalError] = useState('');
  const [savingPersonal, setSavingPersonal] = useState(false);

  // Password State
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [pwError, setPwError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Cricket Specifications State
  const [username, setUsername] = useState(user?.username || '');
  const [dob, setDob] = useState(user?.dateOfBirth || '');
  const [experience, setExperience] = useState(
    user?.experience !== undefined && user?.experience !== null
      ? String(user.experience)
      : ''
  );
  const [contact, setContact] = useState(user?.contactNumber || '');
  const [battingType, setBattingType] = useState(
    normalizeProfileBattingType(user?.battingType)
  );
  const [detailsError, setDetailsError] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  // Sync local form state cleanly whenever authenticated user loads or updates
  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setEmail(user.email || '');
    setUsername(user.username || '');
    setDob(user.dateOfBirth || '');
    setExperience(
      user.experience !== undefined && user.experience !== null
        ? String(user.experience)
        : ''
    );
    setContact(user.contactNumber || '');
    setBattingType(normalizeProfileBattingType(user.battingType));
  }, [user]);

  const handleSavePersonalInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPersonalError('');

    if (!user) return;
    if (!name.trim() || name.trim().length < 2) {
      setPersonalError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setPersonalError('Please enter a valid email address.');
      return;
    }

    setSavingPersonal(true);
    try {
      const updated = await databaseService.updateUserProfile(user.id, { name, email });
      updateUserProfile(updated);
      showToast('Personal information updated');
    } catch (err: unknown) {
      setPersonalError(
        getAuthErrorMessage(err, 'Failed to update personal information.')
      );
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');

    if (!user) return;
    if (!currentPass) {
      setPwError('Please enter current password.');
      return;
    }
    if (newPass.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPwError('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await databaseService.updatePassword(user.id, currentPass, newPass);
      showToast('Password updated successfully');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err: unknown) {
      setPwError(getAuthErrorMessage(err, 'Failed to update password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setDetailsError('');

    if (!user) return;

    setSavingDetails(true);
    try {
      const updated = await databaseService.updateUserProfile(user.id, {
        dateOfBirth: dob,
        experience,
        contactNumber: contact,
        battingType,
      });
      updateUserProfile(updated);
      showToast('Cricket specifications saved');
    } catch (err: unknown) {
      setDetailsError(
        getAuthErrorMessage(err, 'Failed to update cricket specifications.')
      );
    } finally {
      setSavingDetails(false);
    }
  };

  const initials = name
    ? name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'BC';

  return (
    <AppLayout title="Profile & security">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Account & Profile
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Manage your personal credentials, contact info, and cricket specifications.
          </p>
        </div>

        {/* Profile Identity Card */}
        <div className="card-base flex flex-col sm:flex-row items-center gap-6 p-6">
          <div className="relative">
            {user?.photoUrl ? (
              <img
                src={user.photoUrl}
                alt="Profile"
                className="w-20 h-20 rounded-full object-cover border-2 border-[#2FA95C]"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[#08172A] border-2 border-[#2FA95C] text-[#6AEB87] font-black text-2xl flex items-center justify-center">
                {initials}
              </div>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <h3 className="text-base font-bold text-[#F2F5F7]">
              {user?.name || 'Player Account'}
            </h3>
            <p className="text-xs text-[#8FA3B8] mt-0.5">
              Username: <span className="font-mono text-[#6AEB87]">@{user?.username || '—'}</span>
              {user?.emailVerified === true && (
                <span className="ml-2 badge-tag">Verified</span>
              )}
            </p>
            <p className="text-[11px] text-[#8FA3B8] mt-2">
              Profile photo upload is currently unavailable until server-side media storage is enabled.
            </p>
          </div>
        </div>

        {/* 2-Column: Personal Information & Change Password */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Info Form */}
          <form onSubmit={handleSavePersonalInfo} className="card-base space-y-4" noValidate>
            <h3 className="text-base font-bold text-[#F2F5F7]">Personal Information</h3>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="prof-email">
                Email Address
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-base"
              />
            </div>

            {personalError && (
              <p role="alert" className="text-xs text-red-400">
                {personalError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPersonal}
              className="btn-primary text-xs py-2 px-4 shadow-md shadow-[#6AEB87]/10"
            >
              {savingPersonal ? 'Saving...' : 'Save personal info'}
            </button>
          </form>

          {/* Change Password Form */}
          <form onSubmit={handleUpdatePassword} className="card-base space-y-4" noValidate>
            <h3 className="text-base font-bold text-[#F2F5F7]">Change Password</h3>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="pw-curr">
                Current Password
              </label>
              <input
                id="pw-curr"
                type="password"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="pw-new">
                New Password (8+ chars)
              </label>
              <input
                id="pw-new"
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="pw-conf">
                Confirm New Password
              </label>
              <input
                id="pw-conf"
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="input-base"
              />
            </div>

            {pwError && (
              <p role="alert" className="text-xs text-red-400">
                {pwError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="btn-primary text-xs py-2 px-4 shadow-md shadow-[#6AEB87]/10"
            >
              {savingPassword ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </div>

        {/* Cricket Attributes & Details */}
        <form onSubmit={handleSaveDetails} className="card-base space-y-4" noValidate>
          <div>
            <h3 className="text-base font-bold text-[#F2F5F7]">
              Player Cricket Specifications
            </h3>
            <p className="text-xs text-[#8FA3B8] mt-0.5">
              Customize your batting stance, experience, and contact details.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="det-un">
                Username
              </label>
              <input
                id="det-un"
                type="text"
                value={username}
                readOnly
                disabled
                className="input-base opacity-70 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="det-dob">
                Date of Birth
              </label>
              <input
                id="det-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="det-exp">
                Experience (Years)
              </label>
              <input
                id="det-exp"
                type="number"
                min="0"
                max="60"
                placeholder="Not specified"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="det-contact">
                Contact Phone Number
              </label>
              <input
                id="det-contact"
                type="tel"
                placeholder="Not specified"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="input-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="det-bt">
                Batting Stance / Type
              </label>
              <select
                id="det-bt"
                value={battingType}
                onChange={(e) => setBattingType(e.target.value)}
                className="input-base"
              >
                <option value="">Not specified</option>
                <option value="Right-hand">Right-hand batsman</option>
                <option value="Left-hand">Left-hand batsman</option>
              </select>
            </div>
          </div>

          {detailsError && (
            <p role="alert" className="text-xs text-red-400">
              {detailsError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingDetails}
            className="btn-primary text-xs py-2 px-4 shadow-md shadow-[#6AEB87]/10"
          >
            {savingDetails ? 'Saving...' : 'Save cricket details'}
          </button>
        </form>

        {/* Danger Zone: Log Out */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              logout();
              router.push('/login');
            }}
            className="btn-outline text-red-400 border-red-500/30 hover:bg-red-500/10 text-xs py-2 px-4"
          >
            Log out of Batting Craft
          </button>
        </div>
      </div>
    </AppLayout>
  );
}

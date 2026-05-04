import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Mail, Phone, Save, User } from 'lucide-react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { apiService, getBackendUserId } from '../services/api';
import { useStore } from '../store';

export function EditProfile() {
  const navigate = useNavigate();
  const { user, updateUser } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setPhone(user.phone);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-center">
          <h2 className="text-2xl font-black text-gray-900">Please login</h2>
          <button
            onClick={() => navigate('/login')}
            className="mt-6 rounded-2xl bg-green-500 px-6 py-3 font-semibold text-white shadow-sm shadow-green-200"
          >
            Go to login
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async () => {
    const updates = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    };

    setIsSaving(true);

    try {
      // Update in Zustand store (local)
      updateUser(updates);

      // Sync to backend DB via /api/users/{id}
      const backendUserId = getBackendUserId();
      if (backendUserId) {
        const result = await apiService.updateUser(backendUserId, {
          name: updates.name,
          email: updates.email,
        });

        if (result.ok) {
          toast.success('Profile updated successfully');
        } else {
          console.warn('Backend profile update failed:', result.error);
          toast.warning('Profile saved locally. Backend sync pending.');
        }
      } else {
        toast.success('Profile updated locally');
      }

      navigate('/profile');
    } catch (err) {
      console.error('Profile save error:', err);
      toast.error('Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => navigate('/profile')}
          className="mb-6 flex items-center gap-2 text-sm font-semibold text-green-700 transition-colors hover:text-green-800"
        >
          <ArrowLeft size={16} />
          Back to profile
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-green-100 bg-white p-8 shadow-sm"
        >
          <h1 className="text-3xl font-black text-gray-900">Edit Profile</h1>
          <p className="mt-2 text-sm text-gray-600">
            Keep your details up to date so deliveries and order updates stay accurate.
          </p>

          <div className="mt-8 space-y-5">
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
                <User size={16} />
                Full name
              </span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 outline-none transition-colors focus:border-green-400 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
                <Mail size={16} />
                Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 outline-none transition-colors focus:border-green-400 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
                <Phone size={16} />
                Phone number
              </span>
              <input
                type="tel"
                value={phone}
                maxLength={10}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))}
                className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 outline-none transition-colors focus:border-green-400 focus:bg-white"
              />
            </label>
          </div>

          <button
            onClick={handleSave}
            disabled={!name.trim() || !email.trim() || phone.trim().length !== 10 || isSaving}
            className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-green-500 px-5 py-3 font-semibold text-white transition-colors hover:bg-green-600 disabled:cursor-not-allowed disabled:bg-green-200"
          >
            {isSaving ? (
              <><Loader2 size={16} className="animate-spin" /> Saving...</>
            ) : (
              <><Save size={16} /> Save changes</>
            )}
          </button>
        </motion.div>
      </div>
    </div>
  );
}

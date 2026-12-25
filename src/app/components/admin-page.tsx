import { useState, useEffect, useRef } from 'react';
import { Calendar, Mail, Phone, Plane, Clock, User, FileText, AlertCircle, Download, Send, ExternalLink, LogOut, Trash2, RotateCcw, Edit, Plus, CheckCircle } from 'lucide-react';
import { projectId } from '../utils/supabase/config';
import { EmailConfirmationModal } from './email-confirmation-modal';
import { BookingEditForm } from './booking-edit-form';
import { BaeServiceDetails } from './bae-service-details';
import { BAE_SERVICES, getBaeService } from '../supabase/functions/server/bae-services';
import { APPOINTMENT_FORMAT, bookingRange, getService, isAdministrative } from '../supabase/functions/server/scheduling';
import { ADMIN_OFFICE, applicantCalendarUrl, WST_TERMINAL } from '../appointment-policy';
import { AppointmentOperationsPanel, type AppointmentOperationsData } from './appointment-operations-panel';

interface HistoryEntry {
  timestamp: string;
  action: string;
  details: string;
}

interface Booking extends AppointmentOperationsData {
  bookingId: string;
  name: string;
  email: string;
  phone: string;
  iacraFtn: string;
  aircraftMakeModel: string;
  serviceType: string;
  selectedDate: string;
  selectedTime: string;
  createdAt: string;
  status: string;
  location?: string;
  notes?: string;
  retestCertificationType?: string;
  originalTestDate?: string;
  portionsRemaining?: string;
  appointmentMode?: 'in-person' | 'remote';
  isManualBooking?: boolean;
  examFee?: string;
  history?: HistoryEntry[];
}

interface AdminPageProps {
  accessToken: string;
  onSessionExpired: () => void;
  onLogout?: () => void;
}

export function AdminPage({ accessToken, onSessionExpired, onLogout }: AdminPageProps) {
  const bookingsLoaded = useRef(false);
  const adminFetch: typeof fetch = async (input, options) => {
    if (options?.method && options.method !== 'GET' && !bookingsLoaded.current) {
      throw new Error('Load bookings before making changes.');
    }
    const response = await window.fetch(input, options);
    if (response.status === 401) {
      bookingsLoaded.current = false;
      onSessionExpired();
    } else if (response.status === 403) {
      bookingsLoaded.current = false;
      setError('This account is not authorized to manage bookings (HTTP 403).');
    }
    return response;
  };
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [updatingStatus, setUpdatingStatus] = useState<string>('');
  const [sendingReminder, setSendingReminder] = useState<string>('');
  const [deletingBooking, setDeletingBooking] = useState<string>('');
  const [deletedBookings, setDeletedBookings] = useState<Booking[]>([]);
  const [showDeleted, setShowDeleted] = useState(false);
  const [restoringBooking, setRestoringBooking] = useState<string>('');
  const [permanentlyDeleting, setPermanentlyDeleting] = useState<string>('');
  // Unified email prompt modal state
  const [emailPromptOpen, setEmailPromptOpen] = useState(false);
  const [emailPromptAction, setEmailPromptAction] = useState<'confirm' | 'cancel' | 'update'>('confirm');
  const [emailPromptName, setEmailPromptName] = useState<string>('');
  const [emailPromptCallback, setEmailPromptCallback] = useState<(sendEmail: boolean) => void>(() => () => {});

  // Pending update state (used in onSave callbacks)
  const [pendingUpdateBookingId, setPendingUpdateBookingId] = useState<string>('');
  const [pendingUpdateData, setPendingUpdateData] = useState<any>(null);

  const openEmailPrompt = (
    action: 'confirm' | 'cancel' | 'update',
    name: string,
    callback: (sendEmail: boolean) => void
  ) => {
    setEmailPromptAction(action);
    setEmailPromptName(name);
    setEmailPromptCallback(() => callback);
    setEmailPromptOpen(true);
  };

  // Manual booking creation state
  const [showManualBookingForm, setShowManualBookingForm] = useState(false);
  const [manualBookingData, setManualBookingData] = useState({
    name: '',
    email: '',
    phone: '',
    iacraFtn: '',
    aircraftMakeModel: '',
    serviceType: '',
    selectedDate: '',
    selectedTime: '',
    notes: '',
    retestCertificationType: '',
    examFee: '',
    startTime: '',
    endTime: '',
    location: WST_TERMINAL
  });
  const [creatingBooking, setCreatingBooking] = useState(false);
  const manualBaeService = getBaeService(manualBookingData.serviceType);
  const [bookingCreationSuccess, setBookingCreationSuccess] = useState(false);
  const [editingNotes, setEditingNotes] = useState<string>('');
  const [notesValue, setNotesValue] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [editingBookingId, setEditingBookingId] = useState<string>('');
  const [editingBookingData, setEditingBookingData] = useState<any>(null);
  const [savingBooking, setSavingBooking] = useState(false);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    bookingsLoaded.current = false;
    setLoading(true);
    setError('');
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings`,
        {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (!response.ok) {
        setError(response.status === 403
          ? 'This account is not authorized to manage bookings (HTTP 403).'
          : `The booking service returned HTTP ${response.status}.`);
        return;
      }

      const data = await response.json().catch(() => null);
      if (!Array.isArray(data?.bookings)) {
        setError('The booking service returned an unexpected response.');
        return;
      }
      setBookings(data.bookings);
      bookingsLoaded.current = true;
    } catch {
      setError('The booking service could not be reached.');
    } finally {
      setLoading(false);
    }
  };

  const fetchDeletedBookings = async () => {
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/deleted/all`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch deleted bookings');
      }

      setDeletedBookings(data.bookings || []);
    } catch (err) {
      console.error('Error fetching deleted bookings:', err);
      alert(err instanceof Error ? err.message : 'Failed to load deleted bookings');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getServiceTypeLabel = (serviceType: string) => {
    const administrative = isAdministrative(serviceType) ? getService(serviceType) : undefined;
    if (administrative?.fee !== undefined) return `${administrative.name} ($${administrative.fee.toLocaleString('en-US')})`;

    const labels: { [key: string]: string } = {
      'pp-initial-asel': 'Private Pilot - Airplane Single Engine Land (ASEL) - §61.109(a) ($950)',
      'pp-initial-amel': 'Private Pilot - Airplane Multiengine Land (AMEL) - §61.109(b) ($1,000)',
      'pp-added-class': 'Added Category or Class Rating - §61.63 ($850)',
      'ir-airplane': 'Instrument Rating Airplane - §61.65 ($950)',
      'cp-initial-asel': 'Commercial Pilot - Airplane Single Engine Land (ASEL) - §61.129(a) ($1,000)',
      'cp-initial-amel': 'Commercial Pilot - Airplane Multiengine Land (AMEL) - §61.129(b) ($1,100)',
      'cp-added-class': 'Added Category or Class Rating - §61.63 ($850)',
      'retest-flight-only': 'Retest - Flight Portion Only ($500)',
      'retest-ground-flight': 'Retest - Ground and Flight Portion ($750)',
      'continuation': 'Continuation After Discontinuance',
      'checkride-ppasel': 'Private Pilot - ASEL ($850)', // Legacy
      'checkride-ppamel': 'Private Pilot - AMEL ($950)', // Legacy
      'checkride-ir': 'Instrument Rating Airplane ($950)', // Legacy
      'checkride-cpasel': 'Commercial Pilot - ASEL ($1,000)', // Legacy
      'checkride-cpamel': 'Commercial Pilot - ASEL ($1,000)', // Legacy
      'checkride': 'Private Pilot ASEL Checkride ($850)', // Legacy support
      'atp': 'ATP Limitation Removals ($150)',
    };
    return labels[serviceType] || serviceType;
  };

  // Helper function to format retestCertificationType for display
  const getRetestCertificationLabel = (certType: string) => {
    const labels: { [key: string]: string } = {
      'pp-initial-asel': 'Private Pilot - Airplane Single Engine Land (ASEL)',
      'pp-initial-amel': 'Private Pilot - Airplane Multiengine Land (AMEL)',
      'ir-airplane': 'Instrument Rating - Airplane',
      'cp-initial-asel': 'Commercial Pilot - Airplane Single Engine Land (ASEL)',
      'cp-initial-amel': 'Commercial Pilot - Airplane Multiengine Land (AMEL)',
    };
    return labels[certType] || certType;
  };

  const getStatusColor = (status: string) => {
    const colors: { [key: string]: string } = {
      'pending': 'bg-amber-100 text-amber-800 border-amber-200',
      'confirmed': 'bg-emerald-100 text-emerald-800 border-emerald-200',
      'completed': 'bg-blue-100 text-blue-800 border-blue-200',
      'cancelled': 'bg-red-100 text-red-800 border-red-200'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const filteredBookings = filterStatus === 'all' 
    ? bookings 
    : bookings.filter(b => b.status === filterStatus);

  const upcomingBookings = filteredBookings
    .filter(b => {
      const bookingDate = new Date(b.selectedDate + 'T00:00:00');
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return bookingDate >= today;
    })
    .sort((a, b) => {
      // Sort by date first
      const dateA = new Date(a.selectedDate).getTime();
      const dateB = new Date(b.selectedDate).getTime();
      if (dateA !== dateB) {
        return dateA - dateB;
      }
      // If same date, sort by time
      const timeA = a.selectedTime.split(' - ')[0];
      const timeB = b.selectedTime.split(' - ')[0];
      return timeA.localeCompare(timeB);
    });

  const pastBookings = filteredBookings.filter(b => {
    const bookingDate = new Date(b.selectedDate + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return bookingDate < today;
  });

  const updateBookingStatus = async (bookingId: string, newStatus: string, location?: string, selectedDate?: string, selectedTime?: string, sendEmail: boolean = true) => {
    setUpdatingStatus(bookingId);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ status: newStatus, location, selectedDate, selectedTime, sendEmail }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update booking status');
      }

      // Update local state
      setBookings(prevBookings =>
        prevBookings.map(b =>
          b.bookingId === bookingId ? data.booking : b
        )
      );

      alert([data.warning, data.calendarWarning].filter(Boolean).join(' ') || 'Booking status updated.');
    } catch (err) {
      console.error('Error updating booking status:', err);
      alert(err instanceof Error ? err.message : 'Failed to update booking status');
    } finally {
      setUpdatingStatus('');
    }
  };

  const updateBooking = async (bookingId: string, updatedData: any, sendEmail: boolean = true) => {
    setSavingBooking(true);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ ...updatedData, sendEmail }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update booking');
      }

      setBookings(list => list.map(booking => booking.bookingId === bookingId ? data.booking : booking));

      setEditingBookingId('');
      setEditingBookingData(null);
      alert([data.warning, data.calendarWarning].filter(Boolean).join(' ') || 'Booking updated.');
    } catch (err) {
      console.error('Error updating booking:', err);
      alert(err instanceof Error ? err.message : 'Failed to update booking');
    } finally {
      setSavingBooking(false);
    }
  };

  const bookingOperation = (bookingId: string) => async (suffix: string, payload: object, method: 'POST' | 'PUT' = 'POST') => {
    const response = await adminFetch(
      `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${encodeURIComponent(bookingId)}${suffix}`,
      { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(payload) },
    );
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Booking action failed. Refresh before retrying.');
    if (data.booking) {
      setBookings(list => list.map(booking => booking.bookingId === bookingId ? data.booking : booking));
      setDeletedBookings(list => list.map(booking => booking.bookingId === bookingId ? data.booking : booking));
    }
    return data;
  };

  const sendEmailReminder = async (bookingId: string) => {
    setSendingReminder(bookingId);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}/send-reminder`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send email reminder');
      }

      setBookings(list => list.map(booking => booking.bookingId === bookingId ? data.booking : booking));
      alert(data.warning || 'The reminder was accepted by the email provider. Use Applicant Communications to intentionally resend it.');
    } catch (err) {
      console.error('Error sending email reminder:', err);
      alert(err instanceof Error ? err.message : 'Failed to send email reminder');
    } finally {
      setSendingReminder('');
    }
  };

  const deleteBooking = async (bookingId: string) => {
    // Confirm before deleting
    const booking = bookings.find(b => b.bookingId === bookingId);
    if (!booking) return;
    
    const confirmDelete = window.confirm(
      `Are you sure you want to delete this booking?\n\n` +
      `Name: ${booking.name}\n` +
      `Date: ${formatDate(booking.selectedDate)}\n` +
      `Time: ${booking.selectedTime}\n\n` +
      `This action cannot be undone.`
    );
    
    if (!confirmDelete) return;

    // Ask via modal if they want to notify the applicant
    openEmailPrompt('cancel', booking.name, async (sendEmail) => {
      setDeletingBooking(bookingId);
      try {
        const response = await adminFetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}?sendEmail=${sendEmail}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to delete booking');
        }

        setBookings(prevBookings => prevBookings.filter(b => b.bookingId !== bookingId));

        if (selectedBooking?.bookingId === bookingId) {
          setSelectedBooking(null);
        }

        alert([data.warning, data.calendarWarning].filter(Boolean).join(' ') || 'Booking moved to trash.');
      } catch (err) {
        console.error('Error deleting booking:', err);
        alert(err instanceof Error ? err.message : 'Failed to delete booking');
      } finally {
        setDeletingBooking('');
      }
    });
  };

  const restoreBooking = async (bookingId: string) => {
    // Confirm before restoring
    const booking = deletedBookings.find(b => b.bookingId === bookingId);
    if (!booking) return;
    
    const confirmRestore = window.confirm(
      `Are you sure you want to restore this booking?\n\n` +
      `Name: ${booking.name}\n` +
      `Date: ${formatDate(booking.selectedDate)}\n` +
      `Time: ${booking.selectedTime}\n\n` +
      `This action cannot be undone.`
    );
    
    if (!confirmRestore) return;
    
    setRestoringBooking(bookingId);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}/restore`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to restore booking');
      }

      // Update local state
      setBookings(prevBookings => [...prevBookings, data.booking]);
      setDeletedBookings(list => list.filter(item => item.bookingId !== bookingId));
      
      // Close the details panel if this booking was selected
      if (selectedBooking?.bookingId === bookingId) {
        setSelectedBooking(null);
      }

      alert(data.calendarWarning || 'Booking record restored.');
    } catch (err) {
      console.error('Error restoring booking:', err);
      alert(err instanceof Error ? err.message : 'Failed to restore booking');
    } finally {
      setRestoringBooking('');
    }
  };

  const permanentlyDeleteBooking = async (bookingId: string) => {
    // Confirm before permanently deleting
    const booking = deletedBookings.find(b => b.bookingId === bookingId);
    if (!booking) return;
    
    const confirmDelete = window.confirm(
      `Are you sure you want to permanently delete this booking?\n\n` +
      `Name: ${booking.name}\n` +
      `Date: ${formatDate(booking.selectedDate)}\n` +
      `Time: ${booking.selectedTime}\n\n` +
      `This action cannot be undone.`
    );
    
    if (!confirmDelete) return;
    
    setPermanentlyDeleting(bookingId);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}/permanent`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to permanently delete booking');
      }

      // Update local state - remove from deleted bookings
      setDeletedBookings(prevBookings =>
        prevBookings.filter(b => b.bookingId !== bookingId)
      );
      
      // Close the details panel if this booking was selected
      if (selectedBooking?.bookingId === bookingId) {
        setSelectedBooking(null);
      }

      alert('Booking permanently deleted successfully!');
    } catch (err) {
      console.error('Error permanently deleting booking:', err);
      alert(err instanceof Error ? err.message : 'Failed to permanently delete booking');
    } finally {
      setPermanentlyDeleting('');
    }
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Date', 'Time', 'Service', 'IACRA FTN', 'Aircraft', 'Status', 'Submitted'];
    const rows = bookings.map(b => [
      b.name,
      b.email,
      b.phone,
      b.selectedDate,
      b.selectedTime,
      getServiceTypeLabel(b.serviceType),
      b.iacraFtn,
      b.aircraftMakeModel,
      b.status,
      formatTimestamp(b.createdAt)
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `\"${cell}\"`).join(','))
    ].join('\\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bookings_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const saveNotes = async (bookingId: string) => {
    setSavingNotes(true);
    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/${bookingId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ 
            status: bookings.find(b => b.bookingId === bookingId)?.status || 'pending',
            notes: notesValue,
            sendEmail: false
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save notes');
      }

      // Update local state
      setBookings(prevBookings =>
        prevBookings.map(b =>
          b.bookingId === bookingId ? { ...b, notes: notesValue } : b
        )
      );

      setEditingNotes('');
      alert('Notes saved successfully!');
    } catch (err) {
      console.error('Error saving notes:', err);
      alert(err instanceof Error ? err.message : 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const createManualBooking = async () => {
    // Validate input
    if (!manualBookingData.name || !manualBookingData.email || !manualBookingData.phone || !manualBookingData.iacraFtn || !manualBookingData.aircraftMakeModel || !manualBookingData.serviceType || !manualBookingData.selectedDate || !manualBookingData.selectedTime || !manualBookingData.location) {
      alert('Please fill in all required fields');
      return;
    }

    setCreatingBooking(true);
    setBookingCreationSuccess(false);

    try {
      const response = await adminFetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/bookings/manual`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify(manualBookingData),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create manual booking');
      }

      console.log('Manual booking created successfully:', data);
      setBookingCreationSuccess(true);
      
      // Reload bookings to show the new one
      await fetchBookings();
      
      // Reset form
      setManualBookingData({
        name: '',
        email: '',
        phone: '',
        iacraFtn: '',
        aircraftMakeModel: '',
        serviceType: '',
        selectedDate: '',
        selectedTime: '',
        notes: '',
        retestCertificationType: '',
        examFee: '',
        startTime: '',
        endTime: '',
        location: WST_TERMINAL
      });

      // Hide form after 2 seconds
      setTimeout(() => {
        setShowManualBookingForm(false);
        setBookingCreationSuccess(false);
      }, 2000);

      alert('Manual booking created successfully!');
    } catch (err) {
      console.error('Error creating manual booking:', err);
      alert(err instanceof Error ? err.message : 'Failed to create manual booking');
    } finally {
      setCreatingBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-100 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-emerald-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading bookings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-4 text-4xl font-bold">Admin Dashboard</h1>
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
            <h2 className="text-xl font-semibold">Unable to load bookings</h2>
            <p className="mt-2">{error} Booking actions are unavailable until the list loads.</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => void fetchBookings()} className="min-h-11 rounded-lg bg-emerald-800 px-4 font-semibold text-white">Retry loading bookings</button>
            <button type="button" onClick={onSessionExpired} className="min-h-11 rounded-lg border border-slate-400 bg-white px-4 font-semibold text-slate-900">Sign in again</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-100 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Admin Dashboard</h1>
          <p className="text-gray-600">Manage your appointment bookings</p>
        </div>

        {/* Manual Booking Creation Section */}
        <div className="mb-8">
          <button
            onClick={() => setShowManualBookingForm(!showManualBookingForm)}
            className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2 font-semibold"
          >
            <Plus className="w-5 h-5" />
            {showManualBookingForm ? 'Cancel' : 'Create Manual Booking'}
          </button>

          {showManualBookingForm && (
            <div className="mt-4 bg-white border-2 border-indigo-200 rounded-lg p-6">
              <h3 className="text-xl font-bold text-indigo-900 mb-4">Create a Manual Booking</h3>
              <p className="text-gray-600 mb-6">
                Add a booking manually for applicants who have not used the online booking system.
              </p>

              {bookingCreationSuccess && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-600 mr-3" />
                  <p className="text-green-800">Booking created successfully!</p>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label htmlFor="booking-name" className="block font-semibold mb-2 text-gray-700">
                    Applicant Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    id="booking-name"
                    value={manualBookingData.name}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., John Doe"
                  />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="booking-email" className="block font-semibold mb-2 text-gray-700">
                    Applicant Email <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    id="booking-email"
                    value={manualBookingData.email}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., john.doe@example.com"
                  />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="booking-phone" className="block font-semibold mb-2 text-gray-700">
                    Applicant Phone <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    id="booking-phone"
                    value={manualBookingData.phone}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., (123) 456-7890"
                  />
                </div>

                <div>
                  <label htmlFor="booking-iacra-ftn" className="block font-semibold mb-2 text-gray-700">
                    IACRA FTN <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    id="booking-iacra-ftn"
                    value={manualBookingData.iacraFtn}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, iacraFtn: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., 123456789"
                  />
                </div>

                <div>
                  <label htmlFor="booking-aircraft" className="block font-semibold mb-2 text-gray-700">
                    Aircraft Make/Model <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    id="booking-aircraft"
                    value={manualBookingData.aircraftMakeModel}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, aircraftMakeModel: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., Cessna 172"
                  />
                </div>

                {!manualBaeService && <div>
                  <label htmlFor="booking-exam-fee" className="block font-semibold mb-2 text-gray-700">
                    Exam Fee (Optional)
                  </label>
                  <input
                    type="text"
                    id="booking-exam-fee"
                    value={manualBookingData.examFee}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, examFee: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g., $950"
                  />
                </div>}

                <div className="md:col-span-2">
                  <label htmlFor="booking-service-type" className="block font-semibold mb-2 text-gray-700">
                    Service Type <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="booking-service-type"
                    value={manualBookingData.serviceType}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, serviceType: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select a service...</option>
                    <optgroup label="Private Pilot Certificate">
                      <option value="pp-initial-asel">Private Pilot - Airplane Single Engine Land (ASEL)</option>
                      <option value="pp-initial-amel">Private Pilot - Airplane Multiengine Land (AMEL)</option>
                      <option value="pp-added-class">Added Category or Class Rating</option>
                    </optgroup>
                    <optgroup label="Instrument Rating">
                      <option value="ir-airplane">Instrument Rating Airplane</option>
                    </optgroup>
                    <optgroup label="Commercial Pilot Certificate">
                      <option value="cp-initial-asel">Commercial Pilot - Airplane Single Engine Land (ASEL)</option>
                      <option value="cp-initial-amel">Commercial Pilot - Airplane Multiengine Land (AMEL)</option>
                      <option value="cp-added-class">Added Category or Class Rating</option>
                    </optgroup>
                    <optgroup label="Retests">
                      <option value="retest-flight-only">Retest - Flight Portion Only</option>
                      <option value="retest-ground-flight">Retest - Ground and Flight Portion</option>
                    </optgroup>
                    <optgroup label="Administrative Functions">
                      <option value="foreign">Foreign Pilot</option>
                      <option value="military">Military Competency</option>
                      <option value="cfi-renewal">Flight Instructor Recent Experience / Renewal</option>
                      <option value="ground-instructor">Ground Instructor</option>
                      {BAE_SERVICES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </optgroup>
                  </select>
                  {manualBaeService && (
                    <div className="mt-3">
                      <BaeServiceDetails service={manualBaeService} />
                    </div>
                  )}
                </div>

                {/* Conditional dropdown for retest certification type */}
                {(manualBookingData.serviceType === 'retest-flight-only' || manualBookingData.serviceType === 'retest-ground-flight') && (
                  <div className="md:col-span-2">
                    <label htmlFor="booking-retest-cert-type" className="block font-semibold mb-2 text-gray-700">
                      Which test are you seeking a retest for? <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="booking-retest-cert-type"
                      value={manualBookingData.retestCertificationType}
                      onChange={(e) => setManualBookingData({ ...manualBookingData, retestCertificationType: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select the original test...</option>
                      <optgroup label="Private Pilot">
                        <option value="pp-initial-asel">Private Pilot - Airplane Single Engine Land (ASEL)</option>
                        <option value="pp-initial-amel">Private Pilot - Airplane Multiengine Land (AMEL)</option>
                      </optgroup>
                      <optgroup label="Instrument Rating">
                        <option value="ir-airplane">Instrument Rating Airplane</option>
                      </optgroup>
                      <optgroup label="Commercial Pilot">
                        <option value="cp-initial-asel">Commercial Pilot - Airplane Single Engine Land (ASEL)</option>
                        <option value="cp-initial-amel">Commercial Pilot - Airplane Multiengine Land (AMEL)</option>
                      </optgroup>
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="booking-date" className="block font-semibold mb-2 text-gray-700">
                    Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    id="booking-date"
                    value={manualBookingData.selectedDate}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, selectedDate: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="booking-start-time" className="block font-semibold mb-2 text-gray-700">
                      Start Time <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="booking-start-time"
                      value={manualBookingData.startTime}
                      onChange={(e) => {
                        const start = e.target.value;
                        const end = manualBookingData.endTime;
                        const selectedTime = start && end ? `${start} - ${end}` : '';
                        setManualBookingData({ ...manualBookingData, startTime: start, selectedTime });
                      }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select start time...</option>
                      <option value="6:00 AM">6:00 AM</option>
                      <option value="6:15 AM">6:15 AM</option>
                      <option value="6:30 AM">6:30 AM</option>
                      <option value="6:45 AM">6:45 AM</option>
                      <option value="7:00 AM">7:00 AM</option>
                      <option value="7:15 AM">7:15 AM</option>
                      <option value="7:30 AM">7:30 AM</option>
                      <option value="7:45 AM">7:45 AM</option>
                      <option value="8:00 AM">8:00 AM</option>
                      <option value="8:15 AM">8:15 AM</option>
                      <option value="8:30 AM">8:30 AM</option>
                      <option value="8:45 AM">8:45 AM</option>
                      <option value="9:00 AM">9:00 AM</option>
                      <option value="9:15 AM">9:15 AM</option>
                      <option value="9:30 AM">9:30 AM</option>
                      <option value="9:45 AM">9:45 AM</option>
                      <option value="10:00 AM">10:00 AM</option>
                      <option value="10:15 AM">10:15 AM</option>
                      <option value="10:30 AM">10:30 AM</option>
                      <option value="10:45 AM">10:45 AM</option>
                      <option value="11:00 AM">11:00 AM</option>
                      <option value="11:15 AM">11:15 AM</option>
                      <option value="11:30 AM">11:30 AM</option>
                      <option value="11:45 AM">11:45 AM</option>
                      <option value="12:00 PM">12:00 PM</option>
                      <option value="12:15 PM">12:15 PM</option>
                      <option value="12:30 PM">12:30 PM</option>
                      <option value="12:45 PM">12:45 PM</option>
                      <option value="1:00 PM">1:00 PM</option>
                      <option value="1:15 PM">1:15 PM</option>
                      <option value="1:30 PM">1:30 PM</option>
                      <option value="1:45 PM">1:45 PM</option>
                      <option value="2:00 PM">2:00 PM</option>
                      <option value="2:15 PM">2:15 PM</option>
                      <option value="2:30 PM">2:30 PM</option>
                      <option value="2:45 PM">2:45 PM</option>
                      <option value="3:00 PM">3:00 PM</option>
                      <option value="3:15 PM">3:15 PM</option>
                      <option value="3:30 PM">3:30 PM</option>
                      <option value="3:45 PM">3:45 PM</option>
                      <option value="4:00 PM">4:00 PM</option>
                      <option value="4:15 PM">4:15 PM</option>
                      <option value="4:30 PM">4:30 PM</option>
                      <option value="4:45 PM">4:45 PM</option>
                      <option value="5:00 PM">5:00 PM</option>
                      <option value="5:15 PM">5:15 PM</option>
                      <option value="5:30 PM">5:30 PM</option>
                      <option value="5:45 PM">5:45 PM</option>
                      <option value="6:00 PM">6:00 PM</option>
                      <option value="6:15 PM">6:15 PM</option>
                      <option value="6:30 PM">6:30 PM</option>
                      <option value="6:45 PM">6:45 PM</option>
                      <option value="7:00 PM">7:00 PM</option>
                      <option value="7:15 PM">7:15 PM</option>
                      <option value="7:30 PM">7:30 PM</option>
                      <option value="7:45 PM">7:45 PM</option>
                      <option value="8:00 PM">8:00 PM</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="booking-end-time" className="block font-semibold mb-2 text-gray-700">
                      End Time <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="booking-end-time"
                      value={manualBookingData.endTime}
                      onChange={(e) => {
                        const end = e.target.value;
                        const start = manualBookingData.startTime;
                        const selectedTime = start && end ? `${start} - ${end}` : '';
                        setManualBookingData({ ...manualBookingData, endTime: end, selectedTime });
                      }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select end time...</option>
                      <option value="6:00 AM">6:00 AM</option>
                      <option value="6:15 AM">6:15 AM</option>
                      <option value="6:30 AM">6:30 AM</option>
                      <option value="6:45 AM">6:45 AM</option>
                      <option value="7:00 AM">7:00 AM</option>
                      <option value="7:15 AM">7:15 AM</option>
                      <option value="7:30 AM">7:30 AM</option>
                      <option value="7:45 AM">7:45 AM</option>
                      <option value="8:00 AM">8:00 AM</option>
                      <option value="8:15 AM">8:15 AM</option>
                      <option value="8:30 AM">8:30 AM</option>
                      <option value="8:45 AM">8:45 AM</option>
                      <option value="9:00 AM">9:00 AM</option>
                      <option value="9:15 AM">9:15 AM</option>
                      <option value="9:30 AM">9:30 AM</option>
                      <option value="9:45 AM">9:45 AM</option>
                      <option value="10:00 AM">10:00 AM</option>
                      <option value="10:15 AM">10:15 AM</option>
                      <option value="10:30 AM">10:30 AM</option>
                      <option value="10:45 AM">10:45 AM</option>
                      <option value="11:00 AM">11:00 AM</option>
                      <option value="11:15 AM">11:15 AM</option>
                      <option value="11:30 AM">11:30 AM</option>
                      <option value="11:45 AM">11:45 AM</option>
                      <option value="12:00 PM">12:00 PM</option>
                      <option value="12:15 PM">12:15 PM</option>
                      <option value="12:30 PM">12:30 PM</option>
                      <option value="12:45 PM">12:45 PM</option>
                      <option value="1:00 PM">1:00 PM</option>
                      <option value="1:15 PM">1:15 PM</option>
                      <option value="1:30 PM">1:30 PM</option>
                      <option value="1:45 PM">1:45 PM</option>
                      <option value="2:00 PM">2:00 PM</option>
                      <option value="2:15 PM">2:15 PM</option>
                      <option value="2:30 PM">2:30 PM</option>
                      <option value="2:45 PM">2:45 PM</option>
                      <option value="3:00 PM">3:00 PM</option>
                      <option value="3:15 PM">3:15 PM</option>
                      <option value="3:30 PM">3:30 PM</option>
                      <option value="3:45 PM">3:45 PM</option>
                      <option value="4:00 PM">4:00 PM</option>
                      <option value="4:15 PM">4:15 PM</option>
                      <option value="4:30 PM">4:30 PM</option>
                      <option value="4:45 PM">4:45 PM</option>
                      <option value="5:00 PM">5:00 PM</option>
                      <option value="5:15 PM">5:15 PM</option>
                      <option value="5:30 PM">5:30 PM</option>
                      <option value="5:45 PM">5:45 PM</option>
                      <option value="6:00 PM">6:00 PM</option>
                      <option value="6:15 PM">6:15 PM</option>
                      <option value="6:30 PM">6:30 PM</option>
                      <option value="6:45 PM">6:45 PM</option>
                      <option value="7:00 PM">7:00 PM</option>
                      <option value="7:15 PM">7:15 PM</option>
                      <option value="7:30 PM">7:30 PM</option>
                      <option value="7:45 PM">7:45 PM</option>
                      <option value="8:00 PM">8:00 PM</option>
                      <option value="8:15 PM">8:15 PM</option>
                      <option value="8:30 PM">8:30 PM</option>
                      <option value="8:45 PM">8:45 PM</option>
                      <option value="9:00 PM">9:00 PM</option>
                    </select>
                  </div>
                </div>

                <p className="md:col-span-2 text-sm text-gray-700">{isAdministrative(manualBookingData.serviceType)
                  ? `In-person administrative appointments meet at ${ADMIN_OFFICE}. Eligible Remote Technology can be set in the booking record.`
                  : 'Approve the testing location from the booking record after saving.'}</p>

                <div className="md:col-span-2">
                  <label htmlFor="booking-notes" className="block font-semibold mb-2 text-gray-700">
                    Notes (Optional)
                  </label>
                  <textarea
                    id="booking-notes"
                    value={manualBookingData.notes}
                    onChange={(e) => setManualBookingData({ ...manualBookingData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Additional notes about this booking..."
                  />
                </div>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={createManualBooking}
                  disabled={creatingBooking || !manualBookingData.name || !manualBookingData.email || !manualBookingData.phone || !manualBookingData.iacraFtn || !manualBookingData.aircraftMakeModel || !manualBookingData.serviceType || !manualBookingData.selectedDate || !manualBookingData.selectedTime || !manualBookingData.location}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  {creatingBooking ? 'Creating...' : 'Create Booking'}
                </button>
                <button
                  onClick={() => {
                    setShowManualBookingForm(false);
                    setManualBookingData({
                      name: '',
                      email: '',
                      phone: '',
                      iacraFtn: '',
                      aircraftMakeModel: '',
                      serviceType: '',
                      selectedDate: '',
                      selectedTime: '',
                      notes: '',
                      retestCertificationType: '',
                      examFee: '',
                      startTime: '',
                      endTime: '',
                      location: WST_TERMINAL
                    });
                  }}
                  className="px-6 py-3 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Bookings</p>
                <p className="text-3xl font-bold text-gray-900">{bookings.length}</p>
              </div>
              <Calendar className="w-12 h-12 text-emerald-600" />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Upcoming</p>
                <p className="text-3xl font-bold text-emerald-600">{upcomingBookings.length}</p>
              </div>
              <Clock className="w-12 h-12 text-emerald-600" />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Past</p>
                <p className="text-3xl font-bold text-gray-500">{pastBookings.length}</p>
              </div>
              <FileText className="w-12 h-12 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <label className="font-semibold">Filter by Status:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">All Bookings</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            onClick={fetchBookings}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
          >
            Refresh
          </button>
          <button
            onClick={exportToCSV}
            disabled={bookings.length === 0}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export to CSV
          </button>
          <button
            onClick={() => {
              setShowDeleted(!showDeleted);
              if (!showDeleted) {
                fetchDeletedBookings();
              }
            }}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {showDeleted ? 'Hide Deleted' : 'View Deleted'} ({deletedBookings.length})
          </button>
          {onLogout && (
            <button
              onClick={onLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          )}
        </div>

        {/* Bookings List */}
        {filteredBookings.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
            <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Bookings Found</h3>
            <p className="text-gray-600">
              {filterStatus === 'all' 
                ? 'No appointments have been scheduled yet.'
                : `No ${filterStatus} bookings found.`}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Upcoming Bookings */}
            {upcomingBookings.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold mb-4">Upcoming Appointments</h2>
                <div className="space-y-4">
                  {upcomingBookings.map((booking) => (
                    <div
                      key={booking.bookingId}
                      className="bg-white border-2 border-emerald-200 rounded-lg p-6 hover:shadow-lg transition-shadow"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-xl font-bold text-gray-900 mb-1">{booking.name}</h3>
                          <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold border ${getStatusColor(booking.status)}`}>
                            {booking.status.toUpperCase()}
                          </span>
                        </div>
                        <button
                          onClick={() => setSelectedBooking(selectedBooking?.bookingId === booking.bookingId ? null : booking)}
                          className="text-emerald-600 hover:text-emerald-700 font-semibold"
                        >
                          {selectedBooking?.bookingId === booking.bookingId ? 'Hide Details' : 'View Details'}
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="flex items-center text-gray-700">
                            <Calendar className="w-5 h-5 mr-2 text-emerald-600" />
                            <span className="font-semibold">{formatDate(booking.selectedDate)}</span>
                          </div>
                          <div className="flex items-center text-gray-700">
                            <Clock className="w-5 h-5 mr-2 text-emerald-600" />
                            <span>{booking.selectedTime}</span>
                          </div>
                          <div className="flex items-center text-gray-700">
                            <Mail className="w-5 h-5 mr-2 text-emerald-600" />
                            <a href={`mailto:${booking.email}`} className="hover:underline">{booking.email}</a>
                          </div>
                          <div className="flex items-center text-gray-700">
                            <Phone className="w-5 h-5 mr-2 text-emerald-600" />
                            <a href={`tel:${booking.phone}`} className="hover:underline">{booking.phone}</a>
                          </div>
                        </div>
                        {booking.location && (
                          <div className="flex items-start text-gray-700 pt-2 border-t border-gray-100">
                            <svg className="w-5 h-5 mr-2 text-emerald-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="text-sm">{booking.location}</span>
                          </div>
                        )}
                      </div>

                      {selectedBooking?.bookingId === booking.bookingId && (
                        <div className="mt-6 pt-6 border-t border-gray-200">
                          {editingBookingId === booking.bookingId ? (
                            <BookingEditForm
                              editingBookingData={editingBookingData}
                              setEditingBookingData={setEditingBookingData}
                              onSave={() => {
                                const updatedData = {
                                  selectedDate: editingBookingData.selectedDate,
                                  selectedTime: editingBookingData.selectedTime,
                                  examFee: editingBookingData.examFee,
                                  appointmentMode: editingBookingData.appointmentMode,
                                  rtEligibilityVerified: editingBookingData.rtEligibilityVerified,
                                  notes: editingBookingData.notes
                                };
                                setPendingUpdateBookingId(booking.bookingId);
                                setPendingUpdateData(updatedData);
                                openEmailPrompt('update', booking.name, (sendEmail) => {
                                  updateBooking(booking.bookingId, updatedData, sendEmail);
                                  setPendingUpdateBookingId('');
                                  setPendingUpdateData(null);
                                });
                              }}
                              onCancel={() => {
                                setEditingBookingId('');
                                setEditingBookingData(null);
                              }}
                              savingBooking={savingBooking}
                              booking={booking}
                              getServiceTypeLabel={getServiceTypeLabel}
                              getRetestCertificationLabel={getRetestCertificationLabel}
                            />
                          ) : (
                            // View Mode
                            <div className="grid md:grid-cols-2 gap-4 mb-6">
                              <div>
                                <label className="block text-sm font-semibold text-gray-600 mb-1">IACRA FTN</label>
                                <p className="text-gray-900">{booking.iacraFtn}</p>
                              </div>
                              <div>
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Aircraft</label>
                                <p className="text-gray-900 flex items-center">
                                  <Plane className="w-4 h-4 mr-2 text-emerald-600" />
                                  {booking.aircraftMakeModel}
                                </p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Service Type</label>
                                <p className="text-gray-900">{getServiceTypeLabel(booking.serviceType)}</p>
                              </div>
                              {booking.appointmentMode && (
                                <p className="text-sm text-gray-800"><strong>Requested format:</strong> {booking.appointmentMode === 'remote' ? `${APPOINTMENT_FORMAT.rt} (verify eligibility and coordinate location)` : APPOINTMENT_FORMAT.inPerson}</p>
                              )}
                              {booking.originalTestDate && (
                                <p className="text-sm text-gray-800"><strong>Original practical test:</strong> {formatDate(booking.originalTestDate)}</p>
                              )}
                              {booking.portionsRemaining && (
                                <p className="text-sm text-gray-800 whitespace-pre-wrap"><strong>Portions remaining:</strong> {booking.portionsRemaining}</p>
                              )}
                              {booking.retestCertificationType && (
                                <div className="md:col-span-2">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">Retest For</label>
                                  <p className="text-gray-900">{getRetestCertificationLabel(booking.retestCertificationType)}</p>
                                </div>
                              )}
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Date</label>
                                <p className="text-gray-900">{formatDate(booking.selectedDate)}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Time</label>
                                <p className="text-gray-900">{booking.selectedTime}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Location</label>
                                <p className="text-gray-900">{booking.location || 'Not specified'}</p>
                              </div>
                              {booking.examFee && (
                                <div className="md:col-span-2">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">Exam Fee</label>
                                  <p className="text-gray-900">{booking.examFee}</p>
                                </div>
                              )}
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Notes</label>
                                <p className="text-gray-900 whitespace-pre-wrap bg-gray-50 p-3 rounded-lg min-h-[60px]">
                                  {booking.notes || 'No notes added yet.'}
                                </p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Booking ID</label>
                                <p className="text-gray-500 text-sm font-mono">{booking.bookingId}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Submitted</label>
                                <p className="text-gray-500 text-sm">{formatTimestamp(booking.createdAt)}</p>
                              </div>

                              {/* Activity History Log */}
                              {booking.history && booking.history.length > 0 && (
                                <div className="md:col-span-2 mt-4 pt-4 border-t border-gray-200">
                                  <label className="block text-sm font-semibold text-gray-600 mb-3">Activity History</label>
                                  <div className="space-y-3">
                                    {booking.history.slice().reverse().map((entry, index) => (
                                      <div key={index} className="flex gap-3 text-sm bg-gray-50 p-3 rounded-lg">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center mt-0.5">
                                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                                        </div>
                                        <div className="flex-1">
                                          <div className="font-semibold text-gray-800">{entry.action}</div>
                                          <div className="text-gray-600">{entry.details}</div>
                                          <div className="text-gray-400 text-xs mt-1">{formatTimestamp(entry.timestamp)}</div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {!editingBookingId && <AppointmentOperationsPanel key={booking.bookingId} booking={booking} call={bookingOperation(booking.bookingId)} />}
                          {/* Action Buttons */}
                          <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
                            <button
                              onClick={() => {
                                if (editingBookingId === booking.bookingId) {
                                  setEditingBookingId('');
                                  setEditingBookingData(null);
                                } else {
                                  setEditingBookingId(booking.bookingId);
                                  setEditingBookingData({
                                    ...booking,
                                    startTime: booking.selectedTime.split(' - ')[0] || '',
                                    endTime: booking.selectedTime.split(' - ')[1] || ''
                                  });
                                }
                              }}
                              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                            >
                              <Edit className="w-4 h-4" />
                              {editingBookingId === booking.bookingId ? 'Cancel Edit' : 'Edit Booking'}
                            </button>
                            <div className="flex items-center gap-2">
                              <label className="text-sm font-semibold text-gray-600">Update Status:</label>
                              <select
                                value={booking.status}
                                onChange={(e) => {
                                  const newStatus = e.target.value;
                                  if (newStatus === 'confirmed' || newStatus === 'cancelled') {
                                    const action = newStatus === 'confirmed' ? 'confirm' : 'cancel';
                                    openEmailPrompt(action, booking.name, (sendEmail) => {
                                      updateBookingStatus(booking.bookingId, newStatus, undefined, undefined, undefined, sendEmail);
                                    });
                                  } else {
                                    updateBookingStatus(booking.bookingId, newStatus);
                                  }
                                }}
                                disabled={updatingStatus === booking.bookingId}
                                className="px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                              >
                                <option value="pending">Pending</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">{booking.status === 'pending' ? 'Decline Request' : 'Cancelled'}</option>
                              </select>
                            </div>
                            {booking.status === 'confirmed' && applicantCalendarUrl(booking) && <a
                              href={applicantCalendarUrl(booking)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2"
                            >
                              <ExternalLink className="w-4 h-4" />
                              Add to Google Calendar
                            </a>}
                            {booking.status === 'confirmed' && Date.parse(bookingRange(booking.selectedDate, booking.selectedTime)?.start ?? '') > Date.now() && <button
                              onClick={() => sendEmailReminder(booking.bookingId)}
                              disabled={sendingReminder === booking.bookingId}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <Send className="w-4 h-4" />
                              {sendingReminder === booking.bookingId ? 'Sending...' : 'Send Email Reminder'}
                            </button>}
                            <button
                              onClick={() => deleteBooking(booking.bookingId)}
                              disabled={deletingBooking === booking.bookingId}
                              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <AlertCircle className="w-4 h-4" />
                              {deletingBooking === booking.bookingId ? 'Deleting...' : 'Delete Booking'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Past Bookings */}
            {pastBookings.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold mb-4 text-gray-600">Past Appointments</h2>
                <div className="space-y-4">
                  {pastBookings.map((booking) => (
                    <div
                      key={booking.bookingId}
                      className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-shadow opacity-75"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="text-xl font-bold text-gray-700 mb-1">{booking.name}</h3>
                          <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold border ${getStatusColor(booking.status)}`}>
                            {booking.status.toUpperCase()}
                          </span>
                        </div>
                        <button
                          onClick={() => setSelectedBooking(selectedBooking?.bookingId === booking.bookingId ? null : booking)}
                          className="text-gray-600 hover:text-gray-700 font-semibold"
                        >
                          {selectedBooking?.bookingId === booking.bookingId ? 'Hide Details' : 'View Details'}
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="flex items-center text-gray-600">
                            <Calendar className="w-5 h-5 mr-2 text-gray-400" />
                            <span className="font-semibold">{formatDate(booking.selectedDate)}</span>
                          </div>
                          <div className="flex items-center text-gray-600">
                            <Clock className="w-5 h-5 mr-2 text-gray-400" />
                            <span>{booking.selectedTime}</span>
                          </div>
                          <div className="flex items-center text-gray-600">
                            <Mail className="w-5 h-5 mr-2 text-gray-400" />
                            <a href={`mailto:${booking.email}`} className="hover:underline">{booking.email}</a>
                          </div>
                          <div className="flex items-center text-gray-600">
                            <Phone className="w-5 h-5 mr-2 text-gray-400" />
                            <a href={`tel:${booking.phone}`} className="hover:underline">{booking.phone}</a>
                          </div>
                        </div>
                        {booking.location && (
                          <div className="flex items-start text-gray-600 pt-2 border-t border-gray-100">
                            <svg className="w-5 h-5 mr-2 text-gray-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="text-sm">{booking.location}</span>
                          </div>
                        )}
                      </div>

                      {selectedBooking?.bookingId === booking.bookingId && (
                        <div className="mt-6 pt-6 border-t border-gray-200">
                          {editingBookingId === booking.bookingId ? (
                            <BookingEditForm
                              editingBookingData={editingBookingData}
                              setEditingBookingData={setEditingBookingData}
                              onSave={() => {
                                const updatedData = {
                                  selectedDate: editingBookingData.selectedDate,
                                  selectedTime: editingBookingData.selectedTime,
                                  examFee: editingBookingData.examFee,
                                  appointmentMode: editingBookingData.appointmentMode,
                                  rtEligibilityVerified: editingBookingData.rtEligibilityVerified,
                                  notes: editingBookingData.notes
                                };
                                setPendingUpdateBookingId(booking.bookingId);
                                setPendingUpdateData(updatedData);
                                openEmailPrompt('update', booking.name, (sendEmail) => {
                                  updateBooking(booking.bookingId, updatedData, sendEmail);
                                  setPendingUpdateBookingId('');
                                  setPendingUpdateData(null);
                                });
                              }}
                              onCancel={() => {
                                setEditingBookingId('');
                                setEditingBookingData(null);
                              }}
                              savingBooking={savingBooking}
                              booking={booking}
                              getServiceTypeLabel={getServiceTypeLabel}
                              getRetestCertificationLabel={getRetestCertificationLabel}
                            />
                          ) : (
                            // View Mode
                            <div className="grid md:grid-cols-2 gap-4 mb-6">
                              <div>
                                <label className="block text-sm font-semibold text-gray-600 mb-1">IACRA FTN</label>
                                <p className="text-gray-700">{booking.iacraFtn}</p>
                              </div>
                              <div>
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Aircraft</label>
                                <p className="text-gray-700 flex items-center">
                                  <Plane className="w-4 h-4 mr-2 text-gray-400" />
                                  {booking.aircraftMakeModel}
                                </p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Service Type</label>
                                <p className="text-gray-700">{getServiceTypeLabel(booking.serviceType)}</p>
                              </div>
                              {booking.appointmentMode && (
                                <p className="text-sm text-gray-800"><strong>Requested format:</strong> {booking.appointmentMode === 'remote' ? `${APPOINTMENT_FORMAT.rt} (verify eligibility and coordinate location)` : APPOINTMENT_FORMAT.inPerson}</p>
                              )}
                              {booking.originalTestDate && (
                                <p className="text-sm text-gray-800"><strong>Original practical test:</strong> {formatDate(booking.originalTestDate)}</p>
                              )}
                              {booking.portionsRemaining && (
                                <p className="text-sm text-gray-800 whitespace-pre-wrap"><strong>Portions remaining:</strong> {booking.portionsRemaining}</p>
                              )}
                              {booking.retestCertificationType && (
                                <div className="md:col-span-2">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">Retest For</label>
                                  <p className="text-gray-700">{getRetestCertificationLabel(booking.retestCertificationType)}</p>
                                </div>
                              )}
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Date</label>
                                <p className="text-gray-700">{formatDate(booking.selectedDate)}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Time</label>
                                <p className="text-gray-700">{booking.selectedTime}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Location</label>
                                <p className="text-gray-700">{booking.location || 'Not specified'}</p>
                              </div>
                              {booking.examFee && (
                                <div className="md:col-span-2">
                                  <label className="block text-sm font-semibold text-gray-600 mb-1">Exam Fee</label>
                                  <p className="text-gray-700">{booking.examFee}</p>
                                </div>
                              )}
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Notes</label>
                                <p className="text-gray-700 whitespace-pre-wrap bg-gray-50 p-3 rounded-lg min-h-[60px]">
                                  {booking.notes || 'No notes added yet.'}
                                </p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Booking ID</label>
                                <p className="text-gray-500 text-sm font-mono">{booking.bookingId}</p>
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-sm font-semibold text-gray-600 mb-1">Submitted</label>
                                <p className="text-gray-500 text-sm">{formatTimestamp(booking.createdAt)}</p>
                              </div>

                              {/* Activity History Log */}
                              {booking.history && booking.history.length > 0 && (
                                <div className="md:col-span-2 mt-4 pt-4 border-t border-gray-200">
                                  <label className="block text-sm font-semibold text-gray-600 mb-3">Activity History</label>
                                  <div className="space-y-3">
                                    {booking.history.slice().reverse().map((entry, index) => (
                                      <div key={index} className="flex gap-3 text-sm bg-gray-50 p-3 rounded-lg">
                                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center mt-0.5">
                                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                                        </div>
                                        <div className="flex-1">
                                          <div className="font-semibold text-gray-800">{entry.action}</div>
                                          <div className="text-gray-600">{entry.details}</div>
                                          <div className="text-gray-400 text-xs mt-1">{formatTimestamp(entry.timestamp)}</div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Action Buttons for Past Appointments */}
                          {selectedBooking?.bookingId === booking.bookingId && !editingBookingId && (
                            <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 mt-4">
                              <div className="w-full"><AppointmentOperationsPanel booking={booking} call={bookingOperation(booking.bookingId)} /></div>
                              <button
                                onClick={() => {
                                  setEditingBookingId(booking.bookingId);
                                  setEditingBookingData({
                                    ...booking,
                                    startTime: booking.selectedTime.split(' - ')[0] || '',
                                    endTime: booking.selectedTime.split(' - ')[1] || ''
                                  });
                                }}
                                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                              >
                                <Edit className="w-4 h-4" />
                                Edit Booking
                              </button>
                              <button
                                onClick={() => deleteBooking(booking.bookingId)}
                                disabled={deletingBooking === booking.bookingId}
                                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-4 h-4" />
                                {deletingBooking === booking.bookingId ? 'Deleting...' : 'Delete Booking'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Deleted Bookings Section */}
        {showDeleted && (
          <div className="mt-12 pt-8 border-t-4 border-red-200">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-red-700 flex items-center gap-2">
                  <Trash2 className="w-6 h-6" />
                  Deleted Bookings
                </h2>
                <p className="text-gray-600 mt-1">These bookings can be restored or permanently deleted</p>
              </div>
            </div>

            {deletedBookings.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
                <Trash2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Deleted Bookings</h3>
                <p className="text-gray-600">Deleted bookings will appear here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {deletedBookings.map((booking) => (
                  <div
                    key={booking.bookingId}
                    className="bg-red-50 border-2 border-red-200 rounded-lg p-6 hover:shadow-lg transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-xl font-bold text-gray-900 mb-1">{booking.name}</h3>
                        <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold border ${getStatusColor(booking.status)}`}>
                          {booking.status.toUpperCase()}
                        </span>
                        <p className="text-red-600 text-sm mt-2 flex items-center gap-2">
                          <Trash2 className="w-4 h-4" />
                          Deleted: {formatTimestamp((booking as any).deletedAt)}
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedBooking(selectedBooking?.bookingId === booking.bookingId ? null : booking)}
                        className="text-red-600 hover:text-red-700 font-semibold"
                      >
                        {selectedBooking?.bookingId === booking.bookingId ? 'Hide Details' : 'View Details'}
                      </button>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="flex items-center text-gray-700">
                        <Calendar className="w-5 h-5 mr-2 text-red-600" />
                        <span className="font-semibold">{formatDate(booking.selectedDate)}</span>
                      </div>
                      <div className="flex items-center text-gray-700">
                        <Clock className="w-5 h-5 mr-2 text-red-600" />
                        <span>{booking.selectedTime}</span>
                      </div>
                      <div className="flex items-center text-gray-700">
                        <Mail className="w-5 h-5 mr-2 text-red-600" />
                        <a href={`mailto:${booking.email}`} className="hover:underline">{booking.email}</a>
                      </div>
                      <div className="flex items-center text-gray-700">
                        <Phone className="w-5 h-5 mr-2 text-red-600" />
                        <a href={`tel:${booking.phone}`} className="hover:underline">{booking.phone}</a>
                      </div>
                    </div>

                    {selectedBooking?.bookingId === booking.bookingId && (
                      <div className="mt-6 pt-6 border-t border-red-300">
                        <div className="grid md:grid-cols-2 gap-4 mb-6">
                          <div>
                            <label className="block text-sm font-semibold text-gray-600 mb-1">IACRA FTN</label>
                            <p className="text-gray-900">{booking.iacraFtn}</p>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-600 mb-1">Aircraft</label>
                            <p className="text-gray-900 flex items-center">
                              <Plane className="w-4 h-4 mr-2 text-red-600" />
                              {booking.aircraftMakeModel}
                            </p>
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">Service Type</label>
                            <p className="text-gray-900">{getServiceTypeLabel(booking.serviceType)}</p>
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">Booking ID</label>
                            <p className="text-gray-500 text-sm font-mono">{booking.bookingId}</p>
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">Originally Submitted</label>
                            <p className="text-gray-500 text-sm">{formatTimestamp(booking.createdAt)}</p>
                          </div>
                        </div>

                        <AppointmentOperationsPanel key={booking.bookingId} booking={booking} call={bookingOperation(booking.bookingId)} />
                        {/* Action Buttons for Deleted Bookings */}
                        <div className="flex flex-wrap gap-3 pt-4 border-t border-red-300">
                          <button
                            onClick={() => restoreBooking(booking.bookingId)}
                            disabled={restoringBooking === booking.bookingId}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <RotateCcw className="w-4 h-4" />
                            {restoringBooking === booking.bookingId ? 'Restoring...' : 'Restore Booking'}
                          </button>
                          <button
                            onClick={() => permanentlyDeleteBooking(booking.bookingId)}
                            disabled={permanentlyDeleting === booking.bookingId}
                            className="px-4 py-2 bg-red-700 text-white rounded-lg hover:bg-red-800 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                            {permanentlyDeleting === booking.bookingId ? 'Deleting...' : 'Permanently Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unified Email Prompt Modal */}
      <EmailConfirmationModal
        isOpen={emailPromptOpen}
        onClose={() => setEmailPromptOpen(false)}
        onConfirm={(sendEmail) => {
          emailPromptCallback(sendEmail);
          setEmailPromptOpen(false);
        }}
        action={emailPromptAction}
        applicantName={emailPromptName}
      />
    </div>
  );
}

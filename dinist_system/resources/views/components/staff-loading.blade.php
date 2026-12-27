@props(['language'])
{{-- Use the same loading layout before either staff screen is ready. --}}
<div class="staff-loading" role="status">
    <x-clinic-tooth />
    <span>{{ __('employee_login.loading', [], $language) }}</span>
</div>

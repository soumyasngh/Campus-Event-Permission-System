import RoleLayout from './RoleLayout.jsx';

function RolePlaceholderLayout({ roleTitle }) {
  return (
    <RoleLayout>
      <section className="flex min-h-[70vh] flex-col items-center justify-center text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{roleTitle}</h1>
        <p className="mt-2 text-slate-600">{roleTitle} pages will be added in a later task.</p>
      </section>
    </RoleLayout>
  );
}

export default RolePlaceholderLayout;

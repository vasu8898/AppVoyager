import { AdminPageHeader } from '@/components/admin/admin-shell';
import { CategoryForm } from '@/components/admin/category-form';

export default function NewCategoryPage() {
  return (
    <>
      <AdminPageHeader title="New category" />
      <CategoryForm
        id={null}
        initial={{ name: '', slug: '', description: '', icon: '', position: 100 }}
      />
    </>
  );
}

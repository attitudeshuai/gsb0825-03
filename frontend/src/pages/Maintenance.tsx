import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Text,
  useDisclosure,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  Checkbox,
  HStack,
  IconButton,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiCheck, FiPlay, FiXCircle } from 'react-icons/fi'
import { maintenanceAPI, equipmentAPI } from '../services/api'

const statusMap: any = {
  pending: { label: '待执行', color: 'orange' },
  in_progress: { label: '执行中', color: 'blue' },
  completed: { label: '已完成', color: 'green' },
  cancelled: { label: '已取消', color: 'gray' },
}

const typeMap: any = {
  daily: '日常保养',
  weekly: '周保养',
  monthly: '月保养',
  quarterly: '季度保养',
  yearly: '年度保养',
}

export default function Maintenance() {
  const [plans, setPlans] = useState<any[]>([])
  const [equipments, setEquipments] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selectedPlan, setSelectedPlan] = useState<any>(null)
  const [executeModalOpen, setExecuteModalOpen] = useState(false)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [executeResult, setExecuteResult] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure()
  const cancelRef = useRef<any>()
  const toast = useToast()
  const { isOpen, onOpen, onClose } = useDisclosure()

  const [formData, setFormData] = useState({
    name: '',
    equipmentId: '',
    type: 'monthly',
    planDate: '',
    executor: '',
    content: '',
    remark: '',
    recurring: true,
  })

  useEffect(() => {
    loadPlans()
    loadEquipments()
  }, [page, keyword, status])

  const loadPlans = async () => {
    try {
      const response = await maintenanceAPI.list({
        page,
        pageSize: 10,
        keyword,
        status,
      })
      setPlans(response.data.items)
      setTotal(response.data.total)
    } catch (error) {
      toast({
        title: '加载失败',
        status: 'error',
        duration: 2000,
      })
    }
  }

  const loadEquipments = async () => {
    try {
      const response = await equipmentAPI.list({ pageSize: 100 })
      setEquipments(response.data.items)
    } catch (error) {
      console.error('加载设备列表失败', error)
    }
  }

  const handleSubmit = async () => {
    try {
      if (selectedPlan) {
        await maintenanceAPI.update(selectedPlan.id, formData)
        toast({ title: '更新成功', status: 'success', duration: 2000 })
      } else {
        await maintenanceAPI.create(formData)
        toast({ title: '创建成功', status: 'success', duration: 2000 })
      }
      onClose()
      loadPlans()
    } catch (error: any) {
      toast({
        title: selectedPlan ? '更新失败' : '创建失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleEdit = (plan: any) => {
    setSelectedPlan(plan)
    setFormData({
      name: plan.name,
      equipmentId: plan.equipmentId,
      type: plan.type,
      planDate: plan.planDate?.split('T')[0] || '',
      executor: plan.executor || '',
      content: plan.content || '',
      remark: plan.remark || '',
      recurring: plan.recurring ?? false,
    })
    onOpen()
  }

  const handleStart = async (plan: any) => {
    try {
      await maintenanceAPI.start(plan.id)
      toast({ title: '已开始保养', status: 'success', duration: 2000 })
      loadPlans()
    } catch (error: any) {
      toast({
        title: '操作失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleCancel = (plan: any) => {
    setSelectedPlan(plan)
    setCancelReason('')
    setCancelModalOpen(true)
  }

  const confirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast({ title: '请填写取消原因', status: 'warning', duration: 2000 })
      return
    }
    try {
      await maintenanceAPI.cancel(selectedPlan.id, { reason: cancelReason })
      toast({ title: '保养计划已取消', status: 'success', duration: 2000 })
      setCancelModalOpen(false)
      loadPlans()
    } catch (error: any) {
      toast({
        title: '取消失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleExecute = (plan: any) => {
    setSelectedPlan(plan)
    setExecuteResult('')
    setExecuteModalOpen(true)
  }

  const confirmExecute = async () => {
    try {
      const res = await maintenanceAPI.execute(selectedPlan.id, { result: executeResult })
      toast({
        title: res.data?.message || '执行完成',
        status: 'success',
        duration: 3000,
      })
      setExecuteModalOpen(false)
      loadPlans()
    } catch (error: any) {
      toast({
        title: '执行失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleDelete = (id: number) => {
    setDeleteId(id)
    onDeleteOpen()
  }

  const confirmDelete = async () => {
    if (deleteId === null) return
    try {
      await maintenanceAPI.delete(deleteId)
      toast({ title: '删除成功', status: 'success', duration: 2000 })
      onDeleteClose()
      loadPlans()
    } catch (error) {
      toast({ title: '删除失败', status: 'error', duration: 2000 })
      onDeleteClose()
    }
  }

  const handleAdd = () => {
    setSelectedPlan(null)
    setFormData({
      name: '',
      equipmentId: equipments[0]?.id || '',
      type: 'monthly',
      planDate: new Date().toISOString().split('T')[0],
      executor: '',
      content: '',
      remark: '',
      recurring: true,
    })
    onOpen()
  }

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">保养计划</Heading>
        <Button
          leftIcon={<FiPlus />}
          colorScheme="brand"
          onClick={handleAdd}
        >
          新增计划
        </Button>
      </Flex>

      <Flex mb={6} gap={4}>
        <InputGroup maxW="300px">
          <InputLeftElement pointerEvents="none">
            <FiSearch color="gray.300" />
          </InputLeftElement>
          <Input
            placeholder="搜索计划名称/编号"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </InputGroup>
        <Select
          maxW="200px"
          placeholder="状态"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="pending">待执行</option>
          <option value="in_progress">执行中</option>
          <option value="completed">已完成</option>
          <option value="cancelled">已取消</option>
        </Select>
      </Flex>

      <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              <Th>计划编号</Th>
              <Th>计划名称</Th>
              <Th>设备</Th>
              <Th>类型</Th>
              <Th>计划日期</Th>
              <Th>执行人</Th>
              <Th>状态</Th>
              <Th>操作</Th>
            </Tr>
          </Thead>
          <Tbody>
            {plans.map((plan) => (
              <Tr key={plan.id}>
                <Td fontWeight="medium">{plan.planNo}</Td>
                <Td>{plan.name}</Td>
                <Td>{plan.equipment?.name || '-'}</Td>
                <Td>{typeMap[plan.type] || plan.type}</Td>
                <Td>
                  {plan.planDate?.split('T')[0]}
                  {plan.status === 'pending' &&
                    (() => {
                      const today = new Date()
                      today.setHours(0, 0, 0, 0)
                      const due = new Date(plan.planDate)
                      due.setHours(0, 0, 0, 0)
                      const diffDays = Math.round(
                        (due.getTime() - today.getTime()) / 86400000
                      )
                      if (diffDays < 0) {
                        return (
                          <Badge colorScheme="red" ml={2}>
                            已逾期{-diffDays}天
                          </Badge>
                        )
                      }
                      if (diffDays === 0) {
                        return (
                          <Badge colorScheme="orange" ml={2}>
                            今日到期
                          </Badge>
                        )
                      }
                      return null
                    })()}
                </Td>
                <Td>{plan.executor || '-'}</Td>
                <Td>
                  <Badge colorScheme={statusMap[plan.status]?.color || 'gray'}>
                    {statusMap[plan.status]?.label || plan.status}
                  </Badge>
                </Td>
                <Td>
                  <HStack spacing={2}>
                    {plan.status === 'pending' && (
                      <>
                        <IconButton
                          icon={<FiPlay />}
                          size="sm"
                          variant="ghost"
                          colorScheme="cyan"
                          onClick={() => handleStart(plan)}
                          aria-label="开始保养"
                        />
                        <IconButton
                          icon={<FiXCircle />}
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          onClick={() => handleCancel(plan)}
                          aria-label="取消"
                        />
                      </>
                    )}
                    {plan.status === 'in_progress' && (
                      <IconButton
                        icon={<FiCheck />}
                        size="sm"
                        variant="ghost"
                        colorScheme="green"
                        onClick={() => handleExecute(plan)}
                        aria-label="完成"
                      />
                    )}
                    <IconButton
                      icon={<FiEdit />}
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(plan)}
                      aria-label="编辑"
                    />
                    <IconButton
                      icon={<FiTrash2 />}
                      size="sm"
                      variant="ghost"
                      colorScheme="red"
                      onClick={() => handleDelete(plan.id)}
                      aria-label="删除"
                    />
                  </HStack>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
        <Flex justify="space-between" p={4} align="center">
          <Text color="gray.500">共 {total} 条记录</Text>
          <HStack>
            <Button
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              isDisabled={page === 1}
            >
              上一页
            </Button>
            <Text>第 {page} 页</Text>
            <Button
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              isDisabled={plans.length < 10}
            >
              下一页
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {selectedPlan ? '编辑保养计划' : '新增保养计划'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <SimpleGrid columns={2} spacing={4}>
              <FormControl>
                <FormLabel>计划名称</FormLabel>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>设备</FormLabel>
                <Select
                  value={formData.equipmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, equipmentId: e.target.value })
                  }
                >
                  {equipments
                    .filter((eq) => eq.status !== 'scrapped')
                    .map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.name}
                      </option>
                    ))}
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>类型</FormLabel>
                <Select
                  value={formData.type}
                  onChange={(e) =>
                    setFormData({ ...formData, type: e.target.value })
                  }
                >
                  <option value="daily">日常保养</option>
                  <option value="weekly">周保养</option>
                  <option value="monthly">月保养</option>
                  <option value="quarterly">季度保养</option>
                  <option value="yearly">年度保养</option>
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>计划日期</FormLabel>
                <Input
                  type="date"
                  value={formData.planDate}
                  onChange={(e) =>
                    setFormData({ ...formData, planDate: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>执行人</FormLabel>
                <Input
                  value={formData.executor}
                  onChange={(e) =>
                    setFormData({ ...formData, executor: e.target.value })
                  }
                />
              </FormControl>
              <FormControl gridColumn="span 2">
                <FormLabel>保养内容</FormLabel>
                <Textarea
                  value={formData.content}
                  onChange={(e) =>
                    setFormData({ ...formData, content: e.target.value })
                  }
                />
              </FormControl>
              <FormControl gridColumn="span 2">
                <FormLabel>备注</FormLabel>
                <Textarea
                  value={formData.remark}
                  onChange={(e) =>
                    setFormData({ ...formData, remark: e.target.value })
                  }
                />
              </FormControl>
              <FormControl gridColumn="span 2">
                <Checkbox
                  isChecked={formData.recurring}
                  onChange={(e) =>
                    setFormData({ ...formData, recurring: e.target.checked })
                  }
                >
                  按周期自动生成下一期（完成本期后自动创建下一次{typeMap[formData.type]}计划，取消本期则停止生成）
                </Checkbox>
              </FormControl>
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              取消
            </Button>
            <Button colorScheme="brand" onClick={handleSubmit}>
              {selectedPlan ? '保存' : '创建'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={executeModalOpen} onClose={() => setExecuteModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>完成保养</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <FormControl>
              <FormLabel>保养结果</FormLabel>
              <Textarea
                value={executeResult}
                onChange={(e) => setExecuteResult(e.target.value)}
                placeholder="请输入保养结果描述..."
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setExecuteModalOpen(false)}>
              取消
            </Button>
            <Button colorScheme="green" onClick={confirmExecute}>
              确认完成
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={cancelModalOpen} onClose={() => setCancelModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>取消保养计划</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <FormControl>
              <FormLabel>取消原因</FormLabel>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="请填写取消原因（必填）"
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setCancelModalOpen(false)}>
              返回
            </Button>
            <Button colorScheme="red" onClick={confirmCancel}>
              确认取消
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              删除确认
            </AlertDialogHeader>
            <AlertDialogBody>
              确定要删除此保养计划吗？此操作不可撤销。
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                取消
              </Button>
              <Button colorScheme="red" onClick={confirmDelete} ml={3}>
                确认删除
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  )
}
